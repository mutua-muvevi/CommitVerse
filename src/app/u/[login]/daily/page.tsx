import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CityError, CityLoading } from '@/components/city/CityStatus';
import { DailySkylineExperience } from '@/components/city/DailySkylineExperience';
import { loadContributions } from '@/features/github/loaders';

export const metadata: Metadata = {
  title: 'Daily Skyline · CommitVerse',
  description: 'Every day of a GitHub profile as a building in a 3D city. Created by Joseph Muvevi.',
};

type Params = Promise<{ login: string }>;

const DailyCity = async ({ params }: { params: Params }) => {
  const { login } = await params;
  const result = await loadContributions(decodeURIComponent(login));
  if (!result.ok) return <CityError code={result.code} login={login} resetAt={result.resetAt} />;
  return (
    <DailySkylineExperience
      dataset={result.data}
      avatarUrl={result.profile.avatarUrl}
      modeLinks={{ repositories: `/u/${result.profile.login}`, daily: `/u/${result.profile.login}/daily` }}
    />
  );
};

/** Daily Contribution Skyline for any public GitHub profile. */
const UserDailyPage = ({ params }: { params: Params }) => (
  <Suspense fallback={<CityLoading />}>
    <DailyCity params={params} />
  </Suspense>
);

export default UserDailyPage;
