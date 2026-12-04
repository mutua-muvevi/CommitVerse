import 'server-only';
import { z } from 'zod';
import type { GitHubAppConfig } from './config';

/**
 * GitHub App user authorisation (the web flow).
 *
 * A GitHub App, unlike a classic OAuth App, can only touch what it was granted:
 * CommitVerse asks for read-only repository Metadata and Contents, and the user
 * picks which repositories it may see when installing it.
 */

const USER_AGENT = 'CommitVerse (open source; https://github.com/mutua-muvevi/CommitVerse)';

export const authorizeUrl = (config: GitHubAppConfig, redirectUri: string, state: string): string => {
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  // Never silently reuse another GitHub account that happens to be signed in.
  url.searchParams.set('prompt', 'select_account');
  return url.toString();
};

/** Where users choose (or later change) which repositories CommitVerse may read. */
export const installUrl = (config: GitHubAppConfig, state?: string): string => {
  const url = new URL(`https://github.com/apps/${config.slug}/installations/new`);
  if (state) url.searchParams.set('state', state);
  return url.toString();
};

const TokenResponseSchema = z.union([
  z.object({ access_token: z.string().min(1), expires_in: z.number().optional() }),
  z.object({ error: z.string(), error_description: z.string().optional() }),
]);

export const exchangeCode = async (
  config: GitHubAppConfig,
  code: string,
  redirectUri: string,
): Promise<{ ok: true; token: string; expiresIn: number } | { ok: false; error: string }> => {
  let response: Response;
  try {
    response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, error: 'Could not reach GitHub.' };
  }
  const parsed = TokenResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return { ok: false, error: 'Unexpected response from GitHub.' };
  if ('error' in parsed.data) return { ok: false, error: parsed.data.error_description ?? parsed.data.error };
  // Without token expiry enabled on the app, cap the session at 8 hours anyway.
  return {
    ok: true,
    token: parsed.data.access_token,
    expiresIn: Math.min(parsed.data.expires_in ?? 28_800, 28_800),
  };
};

/** Login of the token's user. */
export const fetchViewerLogin = async (token: string): Promise<string | null> => {
  try {
    const response = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': USER_AGENT,
      },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const parsed = z.object({ login: z.string() }).safeParse(await response.json());
    return parsed.success ? parsed.data.login : null;
  } catch {
    return null;
  }
};

/** Invalidates the token at GitHub immediately (used on disconnect). Best effort. */
export const revokeToken = async (config: GitHubAppConfig, token: string): Promise<void> => {
  try {
    await fetch(`https://api.github.com/applications/${config.clientId}/token`, {
      method: 'DELETE',
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({ access_token: token }),
      cache: 'no-store',
    });
  } catch {
    // The cookie is cleared regardless; the token also expires on its own.
  }
};
