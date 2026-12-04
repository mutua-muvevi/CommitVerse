import { NextResponse, type NextRequest } from 'next/server';
import { githubAppConfig } from '@/features/auth/config';
import { safeEqual } from '@/features/auth/crypto';
import { exchangeCode, fetchViewerLogin } from '@/features/auth/github-app';
import { readOAuthState, writeSession } from '@/features/auth/session';

const fail = (request: NextRequest, reason: string) =>
  NextResponse.redirect(new URL(`/connect?error=${encodeURIComponent(reason)}`, request.url));

/** GitHub redirects here after the user approves (or installs) CommitVerse. */
export const GET = async (request: NextRequest) => {
  const config = githubAppConfig();
  if (!config) return fail(request, 'not-configured');

  const params = request.nextUrl.searchParams;
  const code = params.get('code');
  const state = params.get('state');

  // Installed from github.com without passing through CommitVerse: sign in now.
  if (!code && params.get('setup_action')) {
    return NextResponse.redirect(new URL('/api/auth/github/start?mode=signin', request.url));
  }
  if (!code) return fail(request, 'cancelled');

  const expected = await readOAuthState();
  if (!expected || !state || !safeEqual(expected.state, state)) return fail(request, 'state');

  const redirectUri = new URL('/api/auth/github/callback', request.url).toString();
  const exchanged = await exchangeCode(config, code, redirectUri);
  if (!exchanged.ok) return fail(request, 'exchange');

  const login = await fetchViewerLogin(exchanged.token);
  if (!login) return fail(request, 'profile');

  await writeSession({ token: exchanged.token, login, expiresAt: Date.now() + exchanged.expiresIn * 1000 });
  return NextResponse.redirect(new URL(expected.returnTo, request.url));
};
