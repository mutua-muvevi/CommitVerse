import 'server-only';
import { z } from 'zod';

/**
 * Configuration for "Connect private repositories" (a GitHub App).
 *
 * All values come from server environment variables. If any is missing the
 * feature is switched off and the UI explains why instead of failing.
 */
const ConfigSchema = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  /** The app's URL slug: github.com/apps/<slug>. */
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** At least 32 characters; used to encrypt session cookies. */
  sessionSecret: z.string().min(32),
});

export type GitHubAppConfig = z.infer<typeof ConfigSchema>;

export const githubAppConfig = (): GitHubAppConfig | null => {
  const parsed = ConfigSchema.safeParse({
    clientId: process.env.GITHUB_APP_CLIENT_ID,
    clientSecret: process.env.GITHUB_APP_CLIENT_SECRET,
    slug: process.env.GITHUB_APP_SLUG,
    sessionSecret: process.env.SESSION_SECRET,
  });
  return parsed.success ? parsed.data : null;
};

export const isPrivateAccessConfigured = (): boolean => githubAppConfig() !== null;
