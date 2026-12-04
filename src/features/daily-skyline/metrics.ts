import type { DailyActivity } from '@/types/contributions';

/**
 * The three activity metrics a daily building can be built from. They are kept
 * separate on purpose: a GitHub "contribution" is not the same thing as a commit.
 */
export const DAILY_METRICS = ['contributions', 'commits', 'weighted'] as const;
export type DailyMetric = (typeof DAILY_METRICS)[number];

export const METRIC_INFO: Record<DailyMetric, { label: string; description: string }> = {
  contributions: {
    label: 'Contributions',
    description:
      "The day's contribution count as shown in the GitHub contribution calendar: commits to default branches, opened issues and pull requests, and reviews. It can include private contributions if the user shares them.",
  },
  commits: {
    label: 'Commits',
    description:
      'Commits authored on that day, as reported per repository. Pull requests, issues and reviews do not count.',
  },
  weighted: {
    label: 'Weighted',
    description:
      'Combined activity with commits weighted highest: 3 × commits + 2 × pull requests + issues + reviews.',
  },
};

export const WEIGHTS = { commits: 3, pullRequests: 2, issues: 1, reviews: 1 } as const;

/** The metric's value for a day, or null when the provider did not report what it needs. */
export const metricValue = (day: DailyActivity, metric: DailyMetric): number | null => {
  switch (metric) {
    case 'contributions':
      return day.contributions;
    case 'commits':
      return day.commits;
    case 'weighted':
      if (day.commits === null || day.pullRequests === null || day.issues === null || day.reviews === null) {
        return null;
      }
      return (
        WEIGHTS.commits * day.commits +
        WEIGHTS.pullRequests * day.pullRequests +
        WEIGHTS.issues * day.issues +
        WEIGHTS.reviews * day.reviews
      );
  }
};
