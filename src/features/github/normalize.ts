import { addDays, daysBetween } from '@/features/daily-skyline/calendar';
import type { DailyActivity } from '@/types/contributions';
import { RepositorySummarySchema, type RepositorySummary } from '@/types/repository';
import type { ContributionWindow, GqlRepository } from './schemas';

/**
 * Pure functions turning validated GitHub responses into CommitVerse's
 * provider-agnostic shapes. No network access: easy to test with fixtures.
 */

export const normalizeRepository = (node: GqlRepository): RepositorySummary =>
  RepositorySummarySchema.parse({
    id: `github:${node.id}`,
    name: node.name,
    owner: node.nameWithOwner.split('/')[0] ?? node.nameWithOwner,
    description: node.description,
    url: node.url,
    primaryLanguage: node.primaryLanguage?.name ?? null,
    languages: (node.languages?.edges ?? []).map((edge) => ({
      name: edge.node.name,
      bytes: edge.size,
      color: edge.node.color,
    })),
    topics: node.repositoryTopics.nodes.map((n) => n.topic.name),
    stars: node.stargazerCount,
    forks: node.forkCount,
    openIssues: node.issues.totalCount,
    openPullRequests: node.pullRequests.totalCount,
    // Commits on the default branch (all authors). Empty repositories have no default branch.
    totalCommits: node.defaultBranchRef ? (node.defaultBranchRef.target?.history?.totalCount ?? null) : 0,
    sizeKb: node.diskUsage ?? 0,
    visibility: node.isPrivate ? 'private' : 'public',
    isFork: node.isFork,
    isArchived: node.isArchived,
    createdAt: new Date(node.createdAt).toISOString(),
    updatedAt: new Date(node.updatedAt).toISOString(),
    pushedAt: node.pushedAt ? new Date(node.pushedAt).toISOString() : null,
    // Weekly commit statistics need one REST call per repository; not fetched (yet).
    recentWeeklyCommits: null,
  });

/** Splits [from, to] into consecutive windows of at most `maxDays` days. */
export const contributionWindows = (
  from: string,
  to: string,
  maxDays = 90,
): Array<{ from: string; to: string }> => {
  const windows: Array<{ from: string; to: string }> = [];
  let start = from;
  while (start <= to) {
    const end = addDays(start, maxDays - 1);
    windows.push({ from: start, to: end < to ? end : to });
    start = addDays(end, 1);
  }
  return windows;
};

interface DayAccumulator {
  contributions: number;
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
  repositories: Map<string, number>;
  /** A connection in this day's window had more pages than were fetched. */
  incomplete: { commits: boolean; pullRequests: boolean; issues: boolean; reviews: boolean };
}

/**
 * Merges contribution windows into one entry per day for [from, to].
 *
 * - `contributions` comes from the contribution calendar.
 * - Commits come from per-repository commit contributions; private
 *   repositories are skipped.
 * - If a connection was truncated (more than 100 items in a window), that
 *   field becomes null for the window's days: unknown, not under-counted.
 */
export const mergeContributionWindows = (
  windows: ReadonlyArray<{ from: string; to: string; data: ContributionWindow }>,
  from: string,
  to: string,
  { includePrivate = false }: { includePrivate?: boolean } = {},
): DailyActivity[] => {
  const privateRepos = new Set<string>();
  const days = new Map<string, DayAccumulator>();
  const count = daysBetween(from, to) + 1;
  for (let i = 0; i < count; i += 1) {
    days.set(addDays(from, i), {
      contributions: 0,
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      repositories: new Map(),
      incomplete: { commits: false, pullRequests: false, issues: false, reviews: false },
    });
  }
  const dayOf = (iso: string) => days.get(iso.slice(0, 10));

  for (const window of windows) {
    const { data } = window;
    const inWindow = (date: string) => date >= window.from && date <= window.to;

    for (const week of data.contributionCalendar.weeks) {
      for (const d of week.contributionDays) {
        if (!inWindow(d.date)) continue;
        const acc = days.get(d.date);
        if (acc) acc.contributions = d.contributionCount;
      }
    }

    const flag = (field: keyof DayAccumulator['incomplete']) => {
      for (const [date, acc] of days) if (inWindow(date)) acc.incomplete[field] = true;
    };

    for (const entry of data.commitContributionsByRepository) {
      if (entry.repository.isPrivate && !includePrivate) continue;
      if (entry.repository.isPrivate) privateRepos.add(entry.repository.nameWithOwner);
      if (entry.contributions.pageInfo.hasNextPage) flag('commits');
      for (const node of entry.contributions.nodes) {
        if (!inWindow(node.occurredAt.slice(0, 10))) continue;
        const acc = dayOf(node.occurredAt);
        if (!acc) continue;
        acc.commits += node.commitCount;
        const name = entry.repository.nameWithOwner;
        acc.repositories.set(name, (acc.repositories.get(name) ?? 0) + node.commitCount);
      }
    }

    const tally = (
      connection: ContributionWindow['pullRequestContributions'],
      field: 'pullRequests' | 'issues' | 'reviews',
    ) => {
      if (connection.pageInfo.hasNextPage) flag(field);
      for (const node of connection.nodes) {
        if (!inWindow(node.occurredAt.slice(0, 10))) continue;
        const acc = dayOf(node.occurredAt);
        if (acc) acc[field] += 1;
      }
    };
    tally(data.pullRequestContributions, 'pullRequests');
    tally(data.issueContributions, 'issues');
    tally(data.pullRequestReviewContributions, 'reviews');
  }

  return [...days.entries()].map(([date, acc]) => ({
    date,
    contributions: acc.contributions,
    commits: acc.incomplete.commits ? null : acc.commits,
    pullRequests: acc.incomplete.pullRequests ? null : acc.pullRequests,
    issues: acc.incomplete.issues ? null : acc.issues,
    reviews: acc.incomplete.reviews ? null : acc.reviews,
    repositories: acc.incomplete.commits
      ? null
      : [...acc.repositories.entries()]
          .map(([name, commits]) => ({ name, commits, ...(privateRepos.has(name) ? { private: true } : {}) }))
          .sort((a, b) => b.commits - a.commits),
  }));
};
