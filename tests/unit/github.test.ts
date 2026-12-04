import { describe, expect, it } from 'vitest';
import { isValidLogin, parseLogin } from '@/features/github/login';
import {
  contributionWindows,
  mergeContributionWindows,
  normalizeRepository,
} from '@/features/github/normalize';
import {
  ContributionWindowSchema,
  GqlRepositorySchema,
  type ContributionWindow,
} from '@/features/github/schemas';

describe('GitHub logins', () => {
  it('validates usernames', () => {
    expect(isValidLogin('mutua-muvevi')).toBe(true);
    expect(isValidLogin('-bad')).toBe(false);
    expect(isValidLogin('bad--name')).toBe(false);
    expect(isValidLogin('a'.repeat(40))).toBe(false);
  });

  it('accepts @handles and profile URLs', () => {
    expect(parseLogin('@octocat')).toBe('octocat');
    expect(parseLogin('https://github.com/octocat?tab=repositories')).toBe('octocat');
    expect(parseLogin('  octocat ')).toBe('octocat');
    expect(parseLogin('not a user')).toBeNull();
  });
});

const repoNode = GqlRepositorySchema.parse({
  id: 'R_1',
  name: 'demo',
  nameWithOwner: 'someone/demo',
  description: null,
  url: 'https://github.com/someone/demo',
  primaryLanguage: { name: 'Rust', color: '#dea584' },
  languages: { edges: [{ size: 1200, node: { name: 'Rust', color: '#dea584' } }] },
  repositoryTopics: { nodes: [{ topic: { name: 'cli' } }] },
  stargazerCount: 5,
  forkCount: 1,
  issues: { totalCount: 2 },
  pullRequests: { totalCount: 0 },
  diskUsage: 321,
  isFork: false,
  isArchived: false,
  createdAt: '2024-01-01T10:00:00Z',
  updatedAt: '2026-11-01T10:00:00Z',
  pushedAt: '2026-11-01T10:00:00Z',
  defaultBranchRef: { target: { history: { totalCount: 87 } } },
});

describe('repository normalisation', () => {
  it('maps GitHub fields without inventing anything', () => {
    const repo = normalizeRepository(repoNode);
    expect(repo).toMatchObject({
      name: 'demo',
      owner: 'someone',
      primaryLanguage: 'Rust',
      totalCommits: 87,
      stars: 5,
      openIssues: 2,
      sizeKb: 321,
      topics: ['cli'],
      recentWeeklyCommits: null,
    });
  });

  it('labels visibility', () => {
    expect(normalizeRepository(repoNode).visibility).toBe('public');
    expect(normalizeRepository({ ...repoNode, isPrivate: true }).visibility).toBe('private');
  });

  it('treats a repository without a default branch as having no commits', () => {
    expect(normalizeRepository({ ...repoNode, defaultBranchRef: null }).totalCommits).toBe(0);
  });
});

const window = (overrides: Partial<ContributionWindow> = {}): ContributionWindow =>
  ContributionWindowSchema.parse({
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [
                { date: '2026-01-01', contributionCount: 3 },
                { date: '2026-01-02', contributionCount: 0 },
                { date: '2026-01-03', contributionCount: 9 },
              ],
            },
          ],
        },
        commitContributionsByRepository: [
          {
            repository: { nameWithOwner: 'someone/demo', isPrivate: false },
            contributions: {
              pageInfo: { hasNextPage: false },
              nodes: [
                { occurredAt: '2026-01-01T08:00:00Z', commitCount: 2 },
                { occurredAt: '2026-01-03T08:00:00Z', commitCount: 4 },
              ],
            },
          },
          {
            repository: { nameWithOwner: 'someone/secret', isPrivate: true },
            contributions: {
              pageInfo: { hasNextPage: false },
              nodes: [{ occurredAt: '2026-01-03T08:00:00Z', commitCount: 5 }],
            },
          },
        ],
        pullRequestContributions: {
          pageInfo: { hasNextPage: false },
          nodes: [{ occurredAt: '2026-01-01T12:00:00Z' }],
        },
        issueContributions: { pageInfo: { hasNextPage: false }, nodes: [] },
        pullRequestReviewContributions: { pageInfo: { hasNextPage: false }, nodes: [] },
        ...overrides,
      },
    },
  }).user!.contributionsCollection;

describe('contribution merging', () => {
  it('splits ranges into windows of at most 90 days', () => {
    const windows = contributionWindows('2026-01-01', '2026-12-31');
    expect(windows[0]).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(windows[windows.length - 1]!.to).toBe('2026-12-31');
    expect(windows).toHaveLength(5);
  });

  it('builds one entry per day and skips private repositories', () => {
    const days = mergeContributionWindows(
      [{ from: '2026-01-01', to: '2026-01-03', data: window() }],
      '2026-01-01',
      '2026-01-03',
    );
    expect(days.map((d) => d.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
    expect(days[0]).toMatchObject({ contributions: 3, commits: 2, pullRequests: 1 });
    expect(days[1]).toMatchObject({ contributions: 0, commits: 0 });
    // The calendar may count private work, but the private repository never appears.
    expect(days[2]).toMatchObject({
      contributions: 9,
      commits: 4,
      repositories: [{ name: 'someone/demo', commits: 4 }],
    });
  });

  it('includes and labels private repositories only for the signed-in owner', () => {
    const days = mergeContributionWindows(
      [{ from: '2026-01-01', to: '2026-01-03', data: window() }],
      '2026-01-01',
      '2026-01-03',
      { includePrivate: true },
    );
    expect(days[2]!.commits).toBe(9);
    expect(days[2]!.repositories).toContainEqual({ name: 'someone/secret', commits: 5, private: true });
  });

  it('marks truncated breakdowns as unknown rather than under-counting', () => {
    const truncated = window({
      pullRequestContributions: { pageInfo: { hasNextPage: true }, nodes: [] },
    });
    const days = mergeContributionWindows(
      [{ from: '2026-01-01', to: '2026-01-03', data: truncated }],
      '2026-01-01',
      '2026-01-03',
    );
    expect(days.every((d) => d.pullRequests === null)).toBe(true);
    expect(days[0]!.commits).toBe(2);
  });
});
