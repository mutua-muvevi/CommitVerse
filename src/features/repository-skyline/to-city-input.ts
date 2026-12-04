import { clamp } from '@/engine/core/math';
import type { CityEntityInput, CityInput } from '@/engine/core/types';
import type { DeveloperDataset, RepositorySummary } from '@/types/repository';
import { activityDistrictFor, districtsFor, technologyDistrictFor, type Grouping } from './districts';

/**
 * Repository Skyline mapping: one repository = one building.
 *
 * | Building property | Repository metric                                   |
 * |-------------------|-----------------------------------------------------|
 * | height            | total commits (log-scaled, bounded)                 |
 * | footprint         | repository size (log-scaled, bounded)               |
 * | window lighting   | recency of the last push                            |
 * | detailing / tiers | number of languages and topics                      |
 * | district          | primary language family, or recency (by grouping)   |
 *
 * When a provider does not report a commit count, the building is drawn at the
 * minimum height and the panel says the metric is unavailable. Nothing is
 * estimated or invented.
 */

/** Half-life style decay for "recent activity", in days. */
const ACTIVITY_DECAY_DAYS = 60;
const DAY_MS = 86_400_000;

export type HeightBasis = 'commits' | 'unavailable';

export interface RepositoryMetrics {
  heightBasis: HeightBasis;
  /** 0..1 recency score used for lighting. */
  activity: number;
  /** Days between the last push and the dataset's fetch time; null if unknown. */
  daysSincePush: number | null;
  complexity: number;
}

export const repositoryMetrics = (repo: RepositorySummary, referenceDate: Date): RepositoryMetrics => {
  const daysSincePush = repo.pushedAt
    ? Math.max(0, (referenceDate.getTime() - new Date(repo.pushedAt).getTime()) / DAY_MS)
    : null;
  const activity = daysSincePush === null ? 0 : Math.exp(-daysSincePush / ACTIVITY_DECAY_DAYS);
  const complexity = clamp(
    (Math.max(0, repo.languages.length - 1) / 5) * 0.6 + (Math.min(repo.topics.length, 8) / 8) * 0.4,
    0,
    1,
  );
  return {
    heightBasis: repo.totalCommits === null ? 'unavailable' : 'commits',
    activity: clamp(activity, 0, 1),
    daysSincePush,
    complexity,
  };
};

export interface RepositoryCityInput {
  input: CityInput;
  metricsById: Map<string, RepositoryMetrics>;
  repositoryById: Map<string, RepositorySummary>;
}

export const repositoriesToCityInput = (
  dataset: DeveloperDataset,
  grouping: Grouping,
): RepositoryCityInput => {
  const referenceDate = new Date(dataset.fetchedAt);
  const definitions = districtsFor(grouping);
  const preferred = new Map(definitions.map((d) => [d.key, d.preferredFamilies]));
  const metricsById = new Map<string, RepositoryMetrics>();
  const repositoryById = new Map<string, RepositorySummary>();

  const entities: CityEntityInput[] = dataset.repositories.map((repo) => {
    const metrics = repositoryMetrics(repo, referenceDate);
    metricsById.set(repo.id, metrics);
    repositoryById.set(repo.id, repo);
    const districtKey =
      grouping === 'technology' ? technologyDistrictFor(repo) : activityDistrictFor(repo, referenceDate);
    return {
      id: repo.id,
      label: repo.name,
      districtKey,
      magnitude: repo.totalCommits ?? 0,
      scale: repo.sizeKb,
      activity: metrics.activity,
      complexity: metrics.complexity,
      preferredFamilies: preferred.get(districtKey),
    };
  });

  return {
    input: {
      seed: `${dataset.source}:${dataset.login}`,
      districts: definitions.map(({ key, label, color }) => ({ key, label, color })),
      entities,
      // Every repository exists, so even an unknown commit count gets a (minimum-height) building.
      heightScale: { zeroIsFlat: false },
    },
    metricsById,
    repositoryById,
  };
};
