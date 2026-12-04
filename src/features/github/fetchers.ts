import 'server-only';
import { z } from 'zod';
import { addDays } from '@/features/daily-skyline/calendar';
import type { ContributionDataset } from '@/types/contributions';
import type { DataSource, DeveloperDataset } from '@/types/repository';
import { githubGraphql, mapWithConcurrency, type GitHubResult } from './client';
import { contributionWindows, mergeContributionWindows, normalizeRepository } from './normalize';
import { CONTRIBUTIONS_QUERY, PROFILE_QUERY, REPOSITORIES_QUERY } from './queries';
import {
  ContributionWindowSchema,
  ProfileSchema,
  RepositoriesPageSchema,
  type GqlRepository,
} from './schemas';

/**
 * Uncached GitHub fetchers shared by the public (server token, cached) and the
 * signed-in (user token, never cached) loaders.
 */

/** Repositories beyond this many (most recently pushed first) are not loaded. */
export const MAX_REPOSITORIES = 200;
/** Years of contribution history loaded, counting back from today. */
export const MAX_HISTORY_YEARS = 5;

export interface Profile {
  login: string;
  displayName: string | null;
  avatarUrl: string;
}

export type FetchResult<T> =
  { ok: true; data: T; profile: Profile; truncated: boolean } | Extract<GitHubResult<never>, { ok: false }>;

export interface FetchOptions {
  token: string | null;
  /** Include private repositories: only ever true for the signed-in owner's own data. */
  includePrivate: boolean;
  source: DataSource;
}

const notFound = (login: string) =>
  ({ ok: false, code: 'NOT_FOUND', message: `No GitHub user called "${login}".` }) as const;

export const fetchRepositories = async (
  login: string,
  { token, includePrivate, source }: FetchOptions,
): Promise<FetchResult<DeveloperDataset>> => {
  const nodes: GqlRepository[] = [];
  let after: string | null = null;
  let profile: Profile | null = null;
  let total = 0;

  do {
    const page: GitHubResult<z.infer<typeof RepositoriesPageSchema>> = await githubGraphql(
      REPOSITORIES_QUERY,
      { login, after, privacy: includePrivate ? null : 'PUBLIC' },
      RepositoriesPageSchema,
      token,
    );
    if (!page.ok) return page;
    const user: z.infer<typeof RepositoriesPageSchema>['user'] = page.data.user;
    if (!user) return notFound(login);
    profile = { login: user.login, displayName: user.name, avatarUrl: user.avatarUrl };
    total = user.repositories.totalCount;
    // Defence in depth: never let a private repository through on a public lookup.
    nodes.push(...user.repositories.nodes.filter((n) => includePrivate || !n.isPrivate));
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (after && nodes.length < MAX_REPOSITORIES);

  return {
    ok: true,
    profile: profile!,
    truncated: total > nodes.length,
    data: {
      source,
      login: profile!.login,
      displayName: profile!.displayName,
      fetchedAt: new Date().toISOString(),
      repositories: nodes.map(normalizeRepository),
    },
  };
};

export const fetchContributions = async (
  login: string,
  { token, includePrivate, source }: FetchOptions,
): Promise<FetchResult<ContributionDataset>> => {
  const profileResult = await githubGraphql(PROFILE_QUERY, { login }, ProfileSchema, token);
  if (!profileResult.ok) return profileResult;
  const user = profileResult.data.user;
  if (!user) return notFound(login);

  const today = new Date().toISOString().slice(0, 10);
  const joined = user.createdAt.slice(0, 10);
  const earliest = `${Number(today.slice(0, 4)) - MAX_HISTORY_YEARS + 1}-01-01`;
  const from = joined > earliest ? joined : earliest;
  const windows = contributionWindows(from, today);

  const results = await mapWithConcurrency(windows, 4, (w) =>
    githubGraphql(
      CONTRIBUTIONS_QUERY,
      { login, from: `${w.from}T00:00:00Z`, to: `${addDays(w.to, 1)}T00:00:00Z` },
      ContributionWindowSchema,
      token,
    ),
  );
  const failed = results.find((r) => !r.ok);
  if (failed && !failed.ok) return failed;

  const merged = mergeContributionWindows(
    results.map((r, i) => ({
      ...windows[i]!,
      data: (r as Extract<typeof r, { ok: true }>).data.user!.contributionsCollection,
    })),
    from,
    today,
    { includePrivate },
  );

  return {
    ok: true,
    profile: { login: user.login, displayName: user.name, avatarUrl: user.avatarUrl },
    truncated: joined < earliest,
    data: {
      source,
      login: user.login,
      displayName: user.name,
      fetchedAt: new Date().toISOString(),
      from,
      to: today,
      breakdownAvailable: true,
      days: merged,
    },
  };
};
