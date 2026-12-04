import type { Metadata } from 'next';
import { RepositorySkylineExperience } from '@/components/city/RepositorySkylineExperience';
import { createSampleDataset } from '@/features/repository-skyline/sample-data';

export const metadata: Metadata = {
  title: 'Repository Skyline · CommitVerse',
};

/**
 * Repository Skyline for the built-in sample developer. GitHub-backed data
 * (username lookup and temporary authorisation) arrives in Milestone 6.
 */
const DeveloperCityPage = () => <RepositorySkylineExperience dataset={createSampleDataset()} />;

export default DeveloperCityPage;
