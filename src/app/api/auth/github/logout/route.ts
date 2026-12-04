import { NextResponse, type NextRequest } from 'next/server';
import { githubAppConfig } from '@/features/auth/config';
import { revokeToken } from '@/features/auth/github-app';
import { clearSession, readSession } from '@/features/auth/session';

/**
 * Disconnect: the token is revoked at GitHub straight away and the session
 * cookie is deleted. (POST only, so other sites cannot trigger it with a link.)
 */
export const POST = async (request: NextRequest) => {
  const config = githubAppConfig();
  const session = await readSession();
  if (config && session) await revokeToken(config, session.token);
  await clearSession();
  return NextResponse.redirect(new URL('/connect?disconnected=1', request.url), 303);
};
