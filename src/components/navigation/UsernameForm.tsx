'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { parseLogin } from '@/features/github/login';

/** "Enter a GitHub username" form: goes to that developer's city. */
export const UsernameForm = ({
  autoFocus = false,
  compact = false,
}: {
  autoFocus?: boolean;
  compact?: boolean;
}) => {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const go = (mode: 'repositories' | 'daily') => {
    const login = parseLogin(value);
    if (!login) {
      setError('Enter a GitHub username, for example "octocat".');
      return;
    }
    setError(null);
    router.push(mode === 'daily' ? `/u/${login}/daily` : `/u/${login}`);
  };

  return (
    <form
      className="w-full max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        go('repositories');
      }}
    >
      <div
        className={`flex flex-wrap items-center gap-2 rounded-2xl border border-black/10 bg-white/70 p-1.5 shadow-lg shadow-black/5 backdrop-blur dark:border-white/10 dark:bg-white/[0.04] ${compact ? '' : 'sm:flex-nowrap'}`}
      >
        <span className="hidden pl-3 text-zinc-400 sm:inline" aria-hidden>
          github.com/
        </span>
        <input
          aria-label="GitHub username"
          placeholder="your-username"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-2 pl-3 text-base outline-none placeholder:text-zinc-400 sm:pl-0"
        />
        <button
          type="submit"
          className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Build my city
        </button>
        <button
          type="button"
          onClick={() => go('daily')}
          className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
        >
          Daily skyline
        </button>
      </div>
      {error && <p className="mt-2 pl-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
};
