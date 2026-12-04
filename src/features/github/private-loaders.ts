import 'server-only';
import type { GitHubSession } from '@/features/auth/session';
import type { ContributionDataset } from '@/types/contributions';
import type { DeveloperDataset } from '@/types/repository';
import { fetchContributions, fetchRepositories, type FetchResult } from './fetchers';

/**
 * Loaders for the signed-in user's own data, including private repositories.
 *
 * Deliberately not cached: private data must never sit in a cache shared
 * between visitors, and the token is never passed to a cached function.
 */

export const loadMyRepositories = (session: GitHubSession): Promise<FetchResult<DeveloperDataset>> =>
  fetchRepositories(session.login, {
    token: session.token,
    includePrivate: true,
    source: 'github-authorized',
  });

export const loadMyContributions = (session: GitHubSession): Promise<FetchResult<ContributionDataset>> =>
  fetchContributions(session.login, {
    token: session.token,
    includePrivate: true,
    source: 'github-authorized',
  });
