import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import type { ContributionDataset } from '@/types/contributions';
import type { DeveloperDataset } from '@/types/repository';
import { serverToken } from './client';
import { fetchContributions, fetchRepositories, type FetchResult } from './fetchers';
import { isValidLogin } from './login';

export { MAX_HISTORY_YEARS, MAX_REPOSITORIES, type Profile } from './fetchers';

/**
 * Loaders for public GitHub data, cached per username for an hour (failures
 * for seconds), so a popular profile costs GitHub a handful of requests per
 * hour however many people view it. Expected failures are returned as values
 * because errors lose their type when crossing the cache boundary.
 *
 * Signed-in (private) data never goes through these: see `private-loaders.ts`.
 */

export type LoadResult<T> = FetchResult<T>;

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
  const result = await fetchRepositories(login, {
    token: serverToken(),
    includePrivate: false,
    source: 'github-public',
  });
  if (result.ok) cacheLife('hours');
  else if (result.code === 'NOT_FOUND') cacheLife('minutes');
  else cacheLife('seconds');
  return result;
};

export const loadContributions = async (login: string): Promise<LoadResult<ContributionDataset>> => {
  'use cache';
  cacheTag(`github:${login.toLowerCase()}`);
  if (!isValidLogin(login)) {
    cacheLife('hours');
    return invalidLogin;
  }
  const result = await fetchContributions(login, {
    token: serverToken(),
    includePrivate: false,
    source: 'github-public',
  });
  if (result.ok) cacheLife('hours');
  else if (result.code === 'NOT_FOUND') cacheLife('minutes');
  else cacheLife('seconds');
  return result;
};
