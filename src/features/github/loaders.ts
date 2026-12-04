import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { addDays } from '@/features/daily-skyline/calendar';
import type { ContributionDataset } from '@/types/contributions';
import type { DeveloperDataset } from '@/types/repository';
import { githubGraphql, mapWithConcurrency, type GitHubResult } from './client';
import { isValidLogin } from './login';
import { contributionWindows, mergeContributionWindows, normalizeRepository } from './normalize';
import { CONTRIBUTIONS_QUERY, PROFILE_QUERY, REPOSITORIES_QUERY } from './queries';
import { z } from 'zod';
import {
  ContributionWindowSchema,
  ProfileSchema,
  RepositoriesPageSchema,
  type GqlRepository,
} from './schemas';

/**
 * Cached loaders for public GitHub data.
 *
 * Results are cached per username for an hour (failures for seconds), so a
 * popular profile costs GitHub a handful of requests per hour no matter how
 * many people view it. Expected failures are returned as values because
 * errors lose their type when crossing the cache boundary.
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

export type LoadResult<T> =
  { ok: true; data: T; profile: Profile; truncated: boolean } | Extract<GitHubResult<never>, { ok: false }>;

const invalidLogin = {
  ok: false,
  code: 'NOT_FOUND',
  message: 'That is not a valid GitHub username.',
} as const;

export const loadRepositories = async (login: string): Promise<LoadResult<DeveloperDataset>> => {
  'use cache';
  cacheTag(`github:${login.toLowerCase()}`);
  if (!isValidLogin(login)) {
    cacheLife('hours');
    return invalidLogin;
  }

  const nodes: GqlRepository[] = [];
  let after: string | null = null;
  let profile: Profile | null = null;
  let total = 0;

  do {
    const page: GitHubResult<z.infer<typeof RepositoriesPageSchema>> = await githubGraphql(
      REPOSITORIES_QUERY,
      { login, after },
      RepositoriesPageSchema,
    );
    if (!page.ok) {
      cacheLife('seconds');
      return page;
    }
    const user: z.infer<typeof RepositoriesPageSchema>['user'] = page.data.user;
    if (!user) {
      cacheLife('minutes');
      return { ok: false, code: 'NOT_FOUND', message: `No GitHub user called "${login}".` };
    }
    profile = { login: user.login, displayName: user.name, avatarUrl: user.avatarUrl };
    total = user.repositories.totalCount;
    nodes.push(...user.repositories.nodes);
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (after && nodes.length < MAX_REPOSITORIES);

  cacheLife('hours');
  return {
    ok: true,
    profile: profile!,
    truncated: total > nodes.length,
    data: {
      source: 'github-public',
      login: profile!.login,
      displayName: profile!.displayName,
      fetchedAt: new Date().toISOString(),
      repositories: nodes.map(normalizeRepository),
    },
  };
};

export const loadContributions = async (login: string): Promise<LoadResult<ContributionDataset>> => {
  'use cache';
  cacheTag(`github:${login.toLowerCase()}`);
  if (!isValidLogin(login)) {
    cacheLife('hours');
    return invalidLogin;
  }

  const profileResult = await githubGraphql(PROFILE_QUERY, { login }, ProfileSchema);
  if (!profileResult.ok) {
    cacheLife('seconds');
    return profileResult;
  }
  const user = profileResult.data.user;
  if (!user) {
    cacheLife('minutes');
    return { ok: false, code: 'NOT_FOUND', message: `No GitHub user called "${login}".` };
  }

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
    ),
  );
  const failed = results.find((r) => !r.ok);
  if (failed && !failed.ok) {
    cacheLife('seconds');
    return failed;
  }

  const merged = mergeContributionWindows(
    results.map((r, i) => ({
      ...windows[i]!,
      data: (r as Extract<typeof r, { ok: true }>).data.user!.contributionsCollection,
    })),
    from,
    today,
  );

  cacheLife('hours');
  return {
    ok: true,
    profile: { login: user.login, displayName: user.name, avatarUrl: user.avatarUrl },
    truncated: joined < earliest,
    data: {
      source: 'github-public',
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
