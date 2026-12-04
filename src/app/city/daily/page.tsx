import type { Metadata } from 'next';
import { DailySkylineExperience } from '@/components/city/DailySkylineExperience';
import { createSampleContributions } from '@/features/daily-skyline/sample-data';

export const metadata: Metadata = {
  title: 'Daily Skyline · CommitVerse',
};

/** Daily Contribution Skyline for the built-in sample developer. */
const SampleDailyPage = () => (
  <DailySkylineExperience
    dataset={createSampleContributions()}
    modeLinks={{ repositories: '/city/developer', daily: '/city/daily' }}
  />
);

export default SampleDailyPage;
