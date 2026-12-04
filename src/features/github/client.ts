import 'server-only';
import { z } from 'zod';

/**
 * Minimal GitHub GraphQL client for the server.
 *
 * - The token comes from the server environment and never reaches the browser.
 * - Transient failures (5xx, secondary rate limits) are retried with backoff.
 * - Every failure becomes a typed result instead of an exception, so callers
 *   (and the cache boundary) can show a helpful message.
 */

const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const USER_AGENT = 'CommitVerse (open source; https://github.com/mutua-muvevi/CommitVerse)';
const MAX_ATTEMPTS = 3;

export type GitHubErrorCode =
  'NO_TOKEN' | 'BAD_TOKEN' | 'NOT_FOUND' | 'RATE_LIMITED' | 'UPSTREAM' | 'INVALID_RESPONSE';

export type GitHubResult<T> =
  { ok: true; data: T } | { ok: false; code: GitHubErrorCode; message: string; resetAt?: string };

const EnvSchema = z.object({
  GITHUB_TOKEN: z.string().trim().min(1).optional(),
});

/** The configured server token, or null. Read lazily so tests and builds work without one. */
export const serverToken = (): string | null => {
  const parsed = EnvSchema.safeParse({ GITHUB_TOKEN: process.env.GITHUB_TOKEN || undefined });
  return parsed.success ? (parsed.data.GITHUB_TOKEN ?? null) : null;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const GraphQLErrorSchema = z.object({
  message: z.string(),
  type: z.string().optional(),
});

const EnvelopeSchema = z.object({
  data: z.unknown().nullable().optional(),
  errors: z.array(GraphQLErrorSchema).optional(),
});

export const githubGraphql = async <T>(
  query: string,
  variables: Record<string, unknown>,
  schema: z.ZodType<T>,
  token: string | null = serverToken(),
): Promise<GitHubResult<T>> => {
  if (!token) {
    return {
      ok: false,
      code: 'NO_TOKEN',
      message: 'This CommitVerse instance has no GitHub token configured (GITHUB_TOKEN).',
    };
  }

  let lastError: GitHubResult<T> = { ok: false, code: 'UPSTREAM', message: 'GitHub did not respond.' };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(GITHUB_GRAPHQL_URL, {
        method: 'POST',
        headers: {
          Authorization: `bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify({ query, variables }),
        cache: 'no-store',
      });
    } catch {
      lastError = { ok: false, code: 'UPSTREAM', message: 'Could not reach GitHub.' };
      await sleep(400 * attempt);
      continue;
    }

    if (response.status === 401) {
      return { ok: false, code: 'BAD_TOKEN', message: 'GitHub rejected the configured token.' };
    }

    const remaining = response.headers.get('x-ratelimit-remaining');
    const reset = response.headers.get('x-ratelimit-reset');
    const resetAt = reset ? new Date(Number(reset) * 1000).toISOString() : undefined;
    if (response.status === 403 || response.status === 429) {
      if (remaining === '0') {
        return { ok: false, code: 'RATE_LIMITED', message: 'GitHub API rate limit reached.', resetAt };
      }
      // Secondary rate limit: back off and retry.
      const retryAfter = Number(response.headers.get('retry-after') ?? 0);
      lastError = { ok: false, code: 'RATE_LIMITED', message: 'GitHub asked us to slow down.', resetAt };
      await sleep(Math.max(retryAfter * 1000, 1000 * attempt));
      continue;
    }
    if (response.status >= 500) {
      lastError = { ok: false, code: 'UPSTREAM', message: `GitHub returned ${response.status}.` };
      await sleep(500 * attempt);
      continue;
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      return { ok: false, code: 'INVALID_RESPONSE', message: 'GitHub returned an unreadable response.' };
    }
    const envelope = EnvelopeSchema.safeParse(json);
    if (!envelope.success) {
      return { ok: false, code: 'INVALID_RESPONSE', message: 'Unexpected response from GitHub.' };
    }
    const errors = envelope.data.errors ?? [];
    if (errors.some((e) => e.type === 'NOT_FOUND')) {
      return { ok: false, code: 'NOT_FOUND', message: 'No GitHub user with that username.' };
    }
    if (errors.some((e) => e.type === 'RATE_LIMITED')) {
      return { ok: false, code: 'RATE_LIMITED', message: 'GitHub API rate limit reached.', resetAt };
    }
    if (errors.length > 0 && !envelope.data.data) {
      return { ok: false, code: 'UPSTREAM', message: errors[0]!.message };
    }

    const parsed = schema.safeParse(envelope.data.data);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'INVALID_RESPONSE',
        message: 'GitHub data did not match the expected shape.',
      };
    }
    return { ok: true, data: parsed.data };
  }

  return lastError;
};

/** Runs async tasks with a concurrency limit, preserving order. */
export const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index]!, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};
