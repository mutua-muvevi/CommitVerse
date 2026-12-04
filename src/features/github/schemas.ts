import { z } from 'zod';

/**
 * Zod schemas for the slices of GitHub GraphQL responses CommitVerse reads.
 * Everything from GitHub is validated before it is normalised.
 */

const Nullable = <T extends z.ZodType>(schema: T) =>
  schema
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const GqlLanguageSchema = z.object({ name: z.string(), color: Nullable(z.string()) });

export const GqlRepositorySchema = z.object({
  id: z.string(),
  name: z.string(),
  nameWithOwner: z.string(),
  description: Nullable(z.string()),
  url: z.url(),
  primaryLanguage: Nullable(GqlLanguageSchema),
  languages: z
    .object({ edges: z.array(z.object({ size: z.number(), node: GqlLanguageSchema })) })
    .nullable()
    .optional(),
  repositoryTopics: z.object({ nodes: z.array(z.object({ topic: z.object({ name: z.string() }) })) }),
  stargazerCount: z.number(),
  forkCount: z.number(),
  issues: z.object({ totalCount: z.number() }),
  pullRequests: z.object({ totalCount: z.number() }),
  /** Kilobytes. */
  diskUsage: Nullable(z.number()),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  isPrivate: z.boolean().optional().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  pushedAt: Nullable(z.string()),
  defaultBranchRef: Nullable(
    z.object({
      target: Nullable(z.object({ history: z.object({ totalCount: z.number() }).optional() })),
    }),
  ),
});

export const GqlUserSchema = z.object({
  login: z.string(),
  name: Nullable(z.string()),
  avatarUrl: z.url(),
  createdAt: z.string(),
});

export const RepositoriesPageSchema = z.object({
  user: Nullable(
    GqlUserSchema.extend({
      repositories: z.object({
        totalCount: z.number(),
        pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: Nullable(z.string()) }),
        nodes: z.array(GqlRepositorySchema),
      }),
    }),
  ),
});

const ConnectionSchema = z.object({
  pageInfo: z.object({ hasNextPage: z.boolean() }),
  nodes: z.array(z.object({ occurredAt: z.string() })),
});

export const ContributionWindowSchema = z.object({
  user: Nullable(
    z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          weeks: z.array(
            z.object({
              contributionDays: z.array(z.object({ date: z.string(), contributionCount: z.number() })),
            }),
          ),
        }),
        commitContributionsByRepository: z.array(
          z.object({
            repository: z.object({ nameWithOwner: z.string(), isPrivate: z.boolean() }),
            contributions: z.object({
              pageInfo: z.object({ hasNextPage: z.boolean() }),
              nodes: z.array(z.object({ occurredAt: z.string(), commitCount: z.number() })),
            }),
          }),
        ),
        pullRequestContributions: ConnectionSchema,
        issueContributions: ConnectionSchema,
        pullRequestReviewContributions: ConnectionSchema,
      }),
    }),
  ),
});

export const ProfileSchema = z.object({ user: Nullable(GqlUserSchema) });

export type GqlRepository = z.infer<typeof GqlRepositorySchema>;
export type GqlUser = z.infer<typeof GqlUserSchema>;
export type ContributionWindow = NonNullable<
  z.infer<typeof ContributionWindowSchema>['user']
>['contributionsCollection'];
