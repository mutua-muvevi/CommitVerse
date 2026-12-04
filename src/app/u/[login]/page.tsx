import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CityError, CityLoading } from '@/components/city/CityStatus';
import { RepositorySkylineExperience } from '@/components/city/RepositorySkylineExperience';
import { loadRepositories } from '@/features/github/loaders';

export const metadata: Metadata = {
  title: 'Repository Skyline · CommitVerse',
  description: 'A GitHub profile as a procedurally generated 3D city. Created by Joseph Muvevi.',
};

type Params = Promise<{ login: string }>;

const RepositoryCity = async ({ params }: { params: Params }) => {
  const { login } = await params;
  const result = await loadRepositories(decodeURIComponent(login));
  if (!result.ok) return <CityError code={result.code} login={login} resetAt={result.resetAt} />;
  return (
    <RepositorySkylineExperience
      dataset={result.data}
      avatarUrl={result.profile.avatarUrl}
      modeLinks={{ repositories: `/u/${result.profile.login}`, daily: `/u/${result.profile.login}/daily` }}
    />
  );
};

/** Repository Skyline for any public GitHub profile. */
const UserRepositoriesPage = ({ params }: { params: Params }) => (
  <Suspense fallback={<CityLoading />}>
    <RepositoryCity params={params} />
  </Suspense>
);

export default UserRepositoriesPage;
