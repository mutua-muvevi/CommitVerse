import { z } from 'zod';
import { DataSourceSchema } from './repository';

/**
 * Provider-agnostic daily activity.
 *
 * `contributions` is the provider's own contribution count (on GitHub: the
 * number shown in the contribution calendar). The breakdown fields are counted
 * separately and are `null` when the provider did not report them. The two are
 * never treated as interchangeable: the calendar may include contributions
 * (for example private ones) that the breakdown cannot see.
 */
export const DayRepositorySchema = z.object({
  name: z.string().min(1),
  commits: z.number().int().nonnegative(),
  private: z.boolean().optional(),
});

export const DailyActivitySchema = z.object({
  /** Calendar date, YYYY-MM-DD (UTC). */
  date: z.iso.date(),
  contributions: z.number().int().nonnegative(),
  commits: z.number().int().nonnegative().nullable(),
  pullRequests: z.number().int().nonnegative().nullable(),
  issues: z.number().int().nonnegative().nullable(),
  reviews: z.number().int().nonnegative().nullable(),
  /** Repositories committed to on this day; null if unknown. */
  repositories: z.array(DayRepositorySchema).nullable(),
});

export const ContributionDatasetSchema = z.object({
  source: DataSourceSchema,
  login: z.string(),
  displayName: z.string().nullable(),
  fetchedAt: z.iso.datetime(),
  /** First and last day covered by `days` (inclusive). */
  from: z.iso.date(),
  to: z.iso.date(),
  /** Whether commits / PRs / issues / reviews were reported per day. */
  breakdownAvailable: z.boolean(),
  days: z.array(DailyActivitySchema),
});

export type DayRepository = z.infer<typeof DayRepositorySchema>;
export type DailyActivity = z.infer<typeof DailyActivitySchema>;
export type ContributionDataset = z.infer<typeof ContributionDatasetSchema>;
