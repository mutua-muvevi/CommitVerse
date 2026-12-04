import Link from 'next/link';
import type { GitHubErrorCode } from '@/features/github/client';
import { CreatorCredit } from '../navigation/CreatorCredit';
import { UsernameForm } from '../navigation/UsernameForm';

/** Full-screen placeholder while a city is being fetched and generated. */
export const CityLoading = () => (
  <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-zinc-950 text-zinc-100">
    <div className="flex items-end gap-1.5" aria-hidden>
      {[28, 52, 36, 70, 44, 60, 32].map((h, i) => (
        <span
          key={i}
          className="w-3 animate-pulse rounded-t bg-amber-300/80"
          style={{ height: h, animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
    <p className="text-sm text-zinc-400">Reading GitHub history and laying out the streets…</p>
  </div>
);

const MESSAGES: Record<GitHubErrorCode, { title: string; body: string }> = {
  NOT_FOUND: {
    title: 'No such GitHub user',
    body: 'Check the spelling of the username and try again.',
  },
  NO_TOKEN: {
    title: 'GitHub lookup is not configured',
    body: 'This CommitVerse instance has no GITHUB_TOKEN. If you run it yourself, create a fine-grained GitHub token with read-only access to public repositories and add it to .env.local (see the README).',
  },
  BAD_TOKEN: {
    title: 'GitHub rejected this instance’s token',
    body: 'The GITHUB_TOKEN configured on the server is invalid or expired.',
  },
  RATE_LIMITED: {
    title: 'GitHub rate limit reached',
    body: 'Too many requests to GitHub right now. Please try again shortly.',
  },
  UPSTREAM: {
    title: 'GitHub is not responding',
    body: 'GitHub returned an error. Please try again in a moment.',
  },
  INVALID_RESPONSE: {
    title: 'Unexpected data from GitHub',
    body: 'GitHub returned data CommitVerse could not read. Please try again later.',
  },
};

export const CityError = ({
  code,
  login,
  resetAt,
}: {
  code: GitHubErrorCode;
  login: string;
  resetAt?: string;
}) => {
  const message = MESSAGES[code];
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        Commit<span className="text-amber-500 dark:text-amber-300">Verse</span>
      </Link>
      <div className="max-w-lg space-y-2">
        <h1 className="text-2xl font-semibold">{message.title}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          {code === 'NOT_FOUND' ? `“${login}” was not found. ` : ''}
          {message.body}
          {resetAt ? ` The limit resets at ${new Date(resetAt).toUTCString()}.` : ''}
        </p>
      </div>
      <UsernameForm />
      <Link href="/city/developer" className="text-sm text-zinc-500 underline-offset-4 hover:underline">
        Or explore the sample city
      </Link>
      <CreatorCredit className="mt-6 text-sm" />
    </main>
  );
};
