import { createRng } from '@/engine/core/random';
import type { ContributionDataset, DailyActivity } from '@/types/contributions';
import { SAMPLE_REFERENCE_DATE } from '../repository-skyline/sample-data';
import { addDays, daysBetween, weekdayIndex } from './calendar';

/**
 * Fictional, deterministic daily activity for the sample developer: weekday
 * rhythm, quieter weekends, project bursts, holidays and plenty of days with
 * no activity at all, which is what makes a daily skyline interesting.
 */

const SAMPLE_FROM = '2025-01-01';
const SAMPLE_TO = SAMPLE_REFERENCE_DATE.slice(0, 10);
const SAMPLE_REPOS = [
  'atlas-dashboard',
  'neural-notes',
  'rust-raytracer',
  'ui-kit',
  'kv-store',
  'fit-tracker',
];

/** Holiday weeks: no activity at all. */
const HOLIDAYS: ReadonlyArray<readonly [string, string]> = [
  ['2025-04-14', '2025-04-21'],
  ['2025-08-04', '2025-08-17'],
  ['2025-12-22', '2026-01-02'],
  ['2026-07-13', '2026-07-24'],
];

const inHoliday = (day: string) => HOLIDAYS.some(([a, b]) => day >= a && day <= b);

const buildDay = (day: string, index: number): DailyActivity => {
  const rng = createRng(`commitverse-sample-day:${day}`);
  const weekday = weekdayIndex(day);
  const weekend = weekday >= 5;
  // Slow waves of project intensity over the year.
  const wave = 0.55 + 0.45 * Math.sin(index / 23) * Math.sin(index / 61 + 1);
  const active = !inHoliday(day) && rng.chance(weekend ? 0.28 : 0.74 * (0.6 + 0.4 * wave));

  if (!active) {
    return {
      date: day,
      contributions: 0,
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      repositories: [],
    };
  }

  const intensity = Math.max(0.15, wave) * (weekend ? 0.5 : 1);
  const burst = rng.chance(0.05) ? rng.range(2, 3.2) : 1;
  const commits = Math.max(1, Math.round(Math.exp(rng.range(0, 2.6)) * intensity * burst));
  const pullRequests = rng.chance(0.25 * intensity) ? rng.int(1, 3) : 0;
  const issues = rng.chance(0.15) ? rng.int(1, 2) : 0;
  const reviews = rng.chance(0.2 * intensity) ? rng.int(1, 4) : 0;
  const total = commits + pullRequests + issues + reviews;

  // Split the day's commits over one to three distinct repositories.
  const start = rng.int(0, SAMPLE_REPOS.length - 1);
  const repoCount = Math.min(commits, rng.int(1, 3));
  let remaining = commits;
  const repositories = Array.from({ length: repoCount }, (_, i) => {
    const share = i === repoCount - 1 ? remaining : rng.int(1, remaining - (repoCount - i - 1));
    remaining -= share;
    return { name: `sample-developer/${SAMPLE_REPOS[(start + i) % SAMPLE_REPOS.length]}`, commits: share };
  });

  return {
    date: day,
    contributions: total,
    commits,
    pullRequests,
    issues,
    reviews,
    repositories,
  };
};

export const createSampleContributions = (): ContributionDataset => {
  const count = daysBetween(SAMPLE_FROM, SAMPLE_TO) + 1;
  const days = Array.from({ length: count }, (_, i) => buildDay(addDays(SAMPLE_FROM, i), i));
  return {
    source: 'sample',
    login: 'sample-developer',
    displayName: 'Sample Developer',
    fetchedAt: SAMPLE_REFERENCE_DATE,
    from: SAMPLE_FROM,
    to: SAMPLE_TO,
    breakdownAvailable: true,
    days,
  };
};
