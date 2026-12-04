import { NextResponse, type NextRequest } from 'next/server';
import { githubAppConfig } from '@/features/auth/config';
import { randomToken } from '@/features/auth/crypto';
import { authorizeUrl, installUrl } from '@/features/auth/github-app';
import { safeReturnTo } from '@/features/auth/redirects';
import { writeOAuthState } from '@/features/auth/session';

/**
 * Starts "Connect private repositories".
 * ?mode=install  → choose repositories (installs the GitHub App), then sign in
 * ?mode=signin   → sign in with an existing installation
 */
export const GET = async (request: NextRequest) => {
  const config = githubAppConfig();
  if (!config) return NextResponse.redirect(new URL('/connect?error=not-configured', request.url));

  const state = randomToken();
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo'));
  await writeOAuthState(state, returnTo);

  const redirectUri = new URL('/api/auth/github/callback', request.url).toString();
  const target =
    request.nextUrl.searchParams.get('mode') === 'install'
      ? installUrl(config, state)
      : authorizeUrl(config, redirectUri, state);
  return NextResponse.redirect(target);
};
