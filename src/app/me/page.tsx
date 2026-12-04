import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { CityError, CityLoading } from '@/components/city/CityStatus';
import { RepositorySkylineExperience } from '@/components/city/RepositorySkylineExperience';
import { AccountControls } from '@/components/navigation/AccountControls';
import { githubAppConfig } from '@/features/auth/config';
import { installUrl } from '@/features/auth/github-app';
import { readSession } from '@/features/auth/session';
import { loadMyRepositories } from '@/features/github/private-loaders';

export const metadata: Metadata = { title: 'My city · CommitVerse' };

const MyRepositoryCity = async () => {
  // Always decided per request: never prerender anything session-related.
  await connection();
  const session = await readSession();
  const config = githubAppConfig();
  if (!session || !config) redirect('/connect');
  const result = await loadMyRepositories(session);
  if (!result.ok) return <CityError code={result.code} login={session.login} resetAt={result.resetAt} />;
  return (
    <RepositorySkylineExperience
      dataset={result.data}
      avatarUrl={result.profile.avatarUrl}
      modeLinks={{ repositories: '/me', daily: '/me/daily' }}
      account={<AccountControls manageUrl={installUrl(config)} />}
    />
  );
};

/** The signed-in user's own Repository Skyline, private repositories included. */
const MyRepositoriesPage = () => (
  <Suspense fallback={<CityLoading />}>
    <MyRepositoryCity />
  </Suspense>
);

export default MyRepositoriesPage;
