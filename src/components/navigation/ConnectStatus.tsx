'use client';

import { useSearchParams } from 'next/navigation';

const ERRORS: Record<string, string> = {
  'not-configured': 'Private repositories are not enabled on this CommitVerse instance.',
  cancelled: 'GitHub authorisation was cancelled. Nothing was shared.',
  state: 'The sign-in link expired or did not come from this browser. Please start again.',
  exchange: 'GitHub did not accept the authorisation. Please try again.',
  profile: 'Could not read your GitHub profile. Please try again.',
};

/** Result of the last connect / disconnect attempt, from the URL. */
export const ConnectStatus = () => {
  const params = useSearchParams();
  const error = params.get('error');
  if (params.get('disconnected')) {
    return (
      <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
        Disconnected. Your session was deleted and its GitHub token revoked.
      </p>
    );
  }
  if (error) {
    return (
      <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {ERRORS[error] ?? 'Something went wrong. Please try again.'}
      </p>
    );
  }
  return null;
};
