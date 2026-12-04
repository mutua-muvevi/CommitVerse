import { z } from 'zod';

/**
 * Provider-agnostic repository summary.
 *
 * `null` always means "not available from the data source": the UI shows it
 * as unavailable instead of inventing a number. Providers (GitHub today,
 * GitLab or local Git later) normalise into this shape.
 */
export const RepositoryLanguageSchema = z.object({
  name: z.string().min(1),
  /** Bytes of code in this language, as reported by the provider. */
  bytes: z.number().int().nonnegative(),
  color: z.string().nullable(),
});

export const RepositorySummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  owner: z.string().min(1),
  description: z.string().nullable(),
  /** Link to the repository on its provider; null for sample data. */
  url: z.url().nullable(),
  primaryLanguage: z.string().nullable(),
  languages: z.array(RepositoryLanguageSchema),
  topics: z.array(z.string()),
  stars: z.number().int().nonnegative(),
  forks: z.number().int().nonnegative(),
  openIssues: z.number().int().nonnegative().nullable(),
  openPullRequests: z.number().int().nonnegative().nullable(),
  /** Commits on the default branch; null when the provider did not report it. */
  totalCommits: z.number().int().nonnegative().nullable(),
  sizeKb: z.number().nonnegative(),
  /** Private repositories only appear for a signed-in owner, and are labelled as such. */
  visibility: z.enum(['public', 'private']),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  pushedAt: z.iso.datetime().nullable(),
  /** Commits per week for the most recent weeks, oldest first; null if unavailable. */
  recentWeeklyCommits: z.array(z.number().int().nonnegative()).nullable(),
});

export type RepositoryLanguage = z.infer<typeof RepositoryLanguageSchema>;
export type RepositorySummary = z.infer<typeof RepositorySummarySchema>;

export const DataSourceSchema = z.enum(['sample', 'github-public', 'github-authorized']);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const DeveloperDatasetSchema = z.object({
  source: DataSourceSchema,
  login: z.string(),
  displayName: z.string().nullable(),
  /** When the data was fetched; recency is measured against this, never against "now". */
  fetchedAt: z.iso.datetime(),
  repositories: z.array(RepositorySummarySchema),
});

export type DeveloperDataset = z.infer<typeof DeveloperDatasetSchema>;
