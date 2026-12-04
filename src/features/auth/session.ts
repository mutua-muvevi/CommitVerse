import 'server-only';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { githubAppConfig } from './config';
import { seal, unseal } from './crypto';

/**
 * Temporary GitHub session.
 *
 * The user's GitHub token lives only in an encrypted, httpOnly cookie: browser
 * JavaScript cannot read it, the server stores nothing, and the cookie expires
 * together with the token (GitHub App user tokens last 8 hours). No refresh
 * token is kept, so access cannot outlive the session.
 */

export const SESSION_COOKIE = 'cv_session';
export const STATE_COOKIE = 'cv_oauth_state';

const SessionSchema = z.object({
  token: z.string().min(1),
  login: z.string().min(1),
  /** Epoch milliseconds. */
  expiresAt: z.number(),
});

export type GitHubSession = z.infer<typeof SessionSchema>;

const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeSeconds,
});

export const readSession = async (): Promise<GitHubSession | null> => {
  const config = githubAppConfig();
  if (!config) return null;
  const store = await cookies();
  const parsed = SessionSchema.safeParse(unseal(store.get(SESSION_COOKIE)?.value, config.sessionSecret));
  if (!parsed.success || parsed.data.expiresAt <= Date.now()) return null;
  return parsed.data;
};

export const writeSession = async (session: GitHubSession): Promise<void> => {
  const config = githubAppConfig();
  if (!config) throw new Error('Private access is not configured');
  const store = await cookies();
  const maxAge = Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000));
  store.set(SESSION_COOKIE, seal(session, config.sessionSecret), cookieOptions(maxAge));
};

export const clearSession = async (): Promise<void> => {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(STATE_COOKIE);
};

/** One-time OAuth state, bound to this browser for ten minutes (CSRF protection). */
export const writeOAuthState = async (state: string, returnTo: string): Promise<void> => {
  const config = githubAppConfig();
  if (!config) throw new Error('Private access is not configured');
  const store = await cookies();
  store.set(STATE_COOKIE, seal({ state, returnTo }, config.sessionSecret), cookieOptions(600));
};

export const readOAuthState = async (): Promise<{ state: string; returnTo: string } | null> => {
  const config = githubAppConfig();
  if (!config) return null;
  const store = await cookies();
  const parsed = z
    .object({ state: z.string(), returnTo: z.string() })
    .safeParse(unseal(store.get(STATE_COOKIE)?.value, config.sessionSecret));
  store.delete(STATE_COOKIE);
  return parsed.success ? parsed.data : null;
};
