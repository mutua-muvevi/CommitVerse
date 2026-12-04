import Link from 'next/link';
import { CREATOR, CreatorCredit } from '@/components/navigation/CreatorCredit';
import { ConnectPrivateLink } from '@/components/navigation/AccountControls';
import { UsernameForm } from '@/components/navigation/UsernameForm';

const MODES = [
  {
    title: 'Repository Skyline',
    body: 'One repository, one skyscraper. Height from commits, footprint from size, lights from recent activity.',
    status: 'Available',
    available: true,
  },
  {
    title: 'Daily Contribution Skyline',
    body: 'One calendar day, one lot. Months are city blocks, weeks run Monday to Sunday, and quiet days stay flat lawn.',
    status: 'Available',
    available: true,
  },
  {
    title: 'Developer Universe',
    body: 'Fly from your whole city into a repository, then into its days and commits.',
    status: 'Planned: Milestone 5',
    available: false,
  },
] as const;

const HomePage = () => (
  <main className="relative flex min-h-screen flex-col overflow-hidden">
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.14),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(86,204,242,0.12),transparent_55%)]"
    />
    <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
      <span className="text-lg font-semibold tracking-tight">
        Commit<span className="text-amber-500 dark:text-amber-300">Verse</span>
      </span>
      <a
        href={CREATOR.repository}
        className="text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        target="_blank"
        rel="noopener noreferrer"
      >
        Source on GitHub ↗
      </a>
    </header>

    <section className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-16">
      <p className="mb-4 text-sm font-medium tracking-widest text-amber-600 uppercase dark:text-amber-300">
        Your code. Your city. Your legacy.
      </p>
      <h1 className="max-w-3xl text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
        Turn your development history into a city you can walk through.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
        CommitVerse generates a procedural 3D city from repositories and activity: districts for technologies,
        skyscrapers for projects, lights for recent work. Open source, privacy-conscious, and deterministic:
        the same history always builds the same city.
      </p>
      <div className="mt-10 space-y-4">
        <UsernameForm autoFocus />
        <ConnectPrivateLink className="-ml-2" />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Public data only, no sign-in needed. Or explore the sample city:{' '}
          <Link
            href="/city/developer"
            className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-white"
          >
            repositories
          </Link>{' '}
          ·{' '}
          <Link
            href="/city/daily"
            className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-white"
          >
            daily skyline
          </Link>
        </p>
      </div>

      <div className="mt-16 grid gap-4 sm:grid-cols-3">
        {MODES.map((mode) => (
          <div
            key={mode.title}
            className="rounded-2xl border border-black/10 bg-white/60 p-5 backdrop-blur dark:border-white/10 dark:bg-white/[0.03]"
          >
            <h2 className="font-semibold">{mode.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{mode.body}</p>
            <p
              className={`mt-4 text-xs font-medium ${mode.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}`}
            >
              {mode.status}
            </p>
          </div>
        ))}
      </div>
    </section>

    <footer className="relative mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-black/5 px-6 py-6 text-sm dark:border-white/10">
      <CreatorCredit />
      <span className="text-zinc-500 dark:text-zinc-400">Open source · MIT licence</span>
    </footer>
  </main>
);

export default HomePage;
