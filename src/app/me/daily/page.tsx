import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { CityError, CityLoading } from '@/components/city/CityStatus';
import { DailySkylineExperience } from '@/components/city/DailySkylineExperience';
import { AccountControls } from '@/components/navigation/AccountControls';
import { githubAppConfig } from '@/features/auth/config';
import { installUrl } from '@/features/auth/github-app';
import { readSession } from '@/features/auth/session';
import { loadMyContributions } from '@/features/github/private-loaders';

export const metadata: Metadata = { title: 'My daily skyline · CommitVerse' };

const MyDailyCity = async () => {
  // Always decided per request: never prerender anything session-related.
  await connection();
  const session = await readSession();
  const config = githubAppConfig();
  if (!session || !config) redirect('/connect');
  const result = await loadMyContributions(session);
  if (!result.ok) return <CityError code={result.code} login={session.login} resetAt={result.resetAt} />;
  return (
    <DailySkylineExperience
      dataset={result.data}
      avatarUrl={result.profile.avatarUrl}
      modeLinks={{ repositories: '/me', daily: '/me/daily' }}
      account={<AccountControls manageUrl={installUrl(config)} />}
    />
  );
};

/** The signed-in user's own Daily Skyline, private contributions included. */
const MyDailyPage = () => (
  <Suspense fallback={<CityLoading />}>
    <MyDailyCity />
  </Suspense>
);

export default MyDailyPage;
