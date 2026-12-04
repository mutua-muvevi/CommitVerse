import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ConnectStatus } from '@/components/navigation/ConnectStatus';
import { CreatorCredit } from '@/components/navigation/CreatorCredit';
import { isPrivateAccessConfigured } from '@/features/auth/config';
import { readSession } from '@/features/auth/session';

export const metadata: Metadata = {
  title: 'Connect private repositories · CommitVerse',
};

const READS = [
  'Your profile name and avatar',
  'Names, languages, sizes, stars and commit counts of the repositories you choose',
  'Your daily contribution activity (commits, pull requests, issues, reviews)',
];

const NEVER = [
  'No write access of any kind: CommitVerse cannot change, push or delete anything',
  'Your code is never downloaded or stored',
  'No CommitVerse account, no database record, no email address',
  'Your token is never visible to JavaScript in the browser',
];

const Actions = async () => {
  // Read configuration and session at request time, not at build time.
  await connection();
  const configured = isPrivateAccessConfigured();
  const session = await readSession();

  if (!configured) {
    return (
      <p className="rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
        This CommitVerse instance has not set up a GitHub App, so only public data is available here. If you
        run your own copy, see “Private repositories” in the README.
      </p>
    );
  }
  if (session) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/me"
          className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Open my city ({session.login}) →
        </Link>
        <form action="/api/auth/github/logout" method="post">
          <button
            type="submit"
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-500/10"
          >
            Disconnect
          </button>
        </form>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href="/api/auth/github/start?mode=install"
        className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        Choose repositories on GitHub →
      </a>
      <a
        href="/api/auth/github/start?mode=signin"
        className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
      >
        I already chose them: sign in
      </a>
    </div>
  );
};

/** Explains exactly what is shared before anyone authorises CommitVerse. */
const ConnectPage = () => (
  <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-12">
    <Link href="/" className="text-lg font-semibold tracking-tight">
      Commit<span className="text-amber-500 dark:text-amber-300">Verse</span>
    </Link>

    <div className="space-y-3">
      <h1 className="text-3xl font-semibold tracking-tight">Connect private repositories</h1>
      <p className="leading-relaxed text-zinc-600 dark:text-zinc-400">
        Public repositories work without signing in. To include private ones, you grant CommitVerse{' '}
        <strong>temporary, read-only</strong> access through a GitHub App, and{' '}
        <strong>you choose exactly which repositories</strong> it may see.
      </p>
    </div>

    <Suspense fallback={null}>
      <ConnectStatus />
    </Suspense>

    <section className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="font-semibold">What CommitVerse reads</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          {READS.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="font-semibold">What it never does</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          {NEVER.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      </div>
    </section>

    <section className="space-y-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
      <h2 className="font-semibold text-zinc-900 dark:text-white">How long access lasts</h2>
      <p>
        Your session lives in an encrypted cookie for at most 8 hours, then it simply expires. Private
        repositories are shown only to you, are labelled “Private”, and can be hidden before you share a
        screenshot. Nothing about them is cached for other visitors.
      </p>
      <p>
        <strong>Disconnect</strong> deletes the session and revokes its token at GitHub immediately. To remove
        CommitVerse completely, uninstall it in{' '}
        <a
          className="underline"
          href="https://github.com/settings/installations"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub → Settings → Applications → Installed GitHub Apps
        </a>{' '}
        and revoke it under{' '}
        <a
          className="underline"
          href="https://github.com/settings/apps/authorizations"
          target="_blank"
          rel="noopener noreferrer"
        >
          Authorized GitHub Apps
        </a>
        .
      </p>
    </section>

    <Suspense fallback={null}>
      <Actions />
    </Suspense>

    <CreatorCredit className="mt-auto text-sm" />
  </main>
);

export default ConnectPage;
