import type { Metadata } from 'next';
import { RepositorySkylineExperience } from '@/components/city/RepositorySkylineExperience';
import { createSampleDataset } from '@/features/repository-skyline/sample-data';

export const metadata: Metadata = {
  title: 'Repository Skyline · CommitVerse',
};

/** Repository Skyline for the built-in sample developer. */
const SampleRepositoriesPage = () => (
  <RepositorySkylineExperience
    dataset={createSampleDataset()}
    modeLinks={{ repositories: '/city/developer', daily: '/city/daily' }}
  />
);

export default SampleRepositoriesPage;
