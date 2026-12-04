import { describe, expect, it } from 'vitest';
import { rectContains, rectFromCenter, rectsOverlap, type Rect } from '@/engine/core/math';
import type { BuildingModel } from '@/engine/core/types';
import { generateCity } from '@/engine/generation/generate-city';
import {
  addDays,
  monthBlock,
  monthsBetween,
  slotInMonth,
  weekdayIndex,
} from '@/features/daily-skyline/calendar';
import { metricValue } from '@/features/daily-skyline/metrics';
import { createSampleContributions } from '@/features/daily-skyline/sample-data';
import {
  contributionsToCityInput,
  dayEntityId,
  monthRange,
  yearRange,
} from '@/features/daily-skyline/to-city-input';
import {
  ContributionDatasetSchema,
  type ContributionDataset,
  type DailyActivity,
} from '@/types/contributions';

const day = (date: string, contributions: number, extra: Partial<DailyActivity> = {}): DailyActivity => ({
  date,
  contributions,
  commits: contributions,
  pullRequests: 0,
  issues: 0,
  reviews: 0,
  repositories: [],
  ...extra,
});

const dataset = (days: DailyActivity[]): ContributionDataset => ({
  source: 'sample',
  login: 'tester',
  displayName: null,
  fetchedAt: '2026-12-31T00:00:00.000Z',
  from: days[0]!.date,
  to: days[days.length - 1]!.date,
  breakdownAvailable: true,
  days,
});

const footprint = (b: BuildingModel): Rect => {
  const rotated = b.facing % 2 === 1;
  return rectFromCenter(b.x, b.z, rotated ? b.depth : b.width, rotated ? b.width : b.depth);
};

describe('calendar', () => {
  it('starts weeks on Monday', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-06')).toBe(6); // Sunday
  });

  it('places days in month blocks like a wall calendar', () => {
    // December 2026 starts on a Tuesday.
    expect(monthBlock(2026, 11).offset).toBe(1);
    expect(slotInMonth('2026-12-01')).toEqual({ block: '2026-12', column: 0, row: 1 });
    expect(slotInMonth('2026-12-07')).toEqual({ block: '2026-12', column: 1, row: 0 });
    expect(slotInMonth('2026-12-31')).toEqual({ block: '2026-12', column: 4, row: 3 });
    expect(monthBlock(2026, 11).columns).toBe(5);
  });

  it('lists the months of a range', () => {
    expect(monthsBetween('2025-11-15', '2026-02-02').map((m) => m.key)).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
  });
});

describe('metrics', () => {
  it('keeps contributions and commits distinct', () => {
    const d = day('2026-01-05', 7, { commits: 3, pullRequests: 1, issues: 1, reviews: 2 });
    expect(metricValue(d, 'contributions')).toBe(7);
    expect(metricValue(d, 'commits')).toBe(3);
    expect(metricValue(d, 'weighted')).toBe(3 * 3 + 2 * 1 + 1 + 2);
  });

  it('reports an unavailable metric instead of guessing', () => {
    const d = day('2026-01-05', 4, { commits: null });
    expect(metricValue(d, 'commits')).toBeNull();
    expect(metricValue(d, 'weighted')).toBeNull();
    expect(metricValue(d, 'contributions')).toBe(4);
  });
});

describe('daily skyline', () => {
  const week = dataset([
    day('2026-11-30', 0),
    day('2026-12-01', 1),
    day('2026-12-02', 5),
    day('2026-12-03', 12),
    day('2026-12-04', 25),
    day('2026-12-05', 0),
  ]);

  it('keeps zero-activity days flat and builds the rest, taller with more activity', () => {
    const { input } = contributionsToCityInput(
      week,
      { from: '2026-11-30', to: '2026-12-05' },
      'contributions',
    );
    const city = generateCity(input);
    expect(city.flatEntityIds.sort()).toEqual([dayEntityId('2026-11-30'), dayEntityId('2026-12-05')]);
    const height = (date: string) => city.buildings.find((b) => b.id === dayEntityId(date))!.height;
    expect(height('2026-12-01')).toBeLessThan(height('2026-12-02'));
    expect(height('2026-12-02')).toBeLessThan(height('2026-12-03'));
    expect(height('2026-12-03')).toBeLessThan(height('2026-12-04'));
    expect(height('2026-12-04')).toBeCloseTo(130);
    // The two flat days are lawns.
    expect(city.lawns).toHaveLength(2);
  });

  it('never invents days outside the data', () => {
    const { input } = contributionsToCityInput(
      week,
      { from: '2026-01-01', to: '2026-12-31' },
      'contributions',
    );
    expect(input.entities).toHaveLength(6);
  });

  it('validates the sample dataset', () => {
    expect(ContributionDatasetSchema.safeParse(createSampleContributions()).success).toBe(true);
  });

  it('lays out a full sample year without overlaps, inside lots, off the roads', () => {
    const data = createSampleContributions();
    const { input } = contributionsToCityInput(data, yearRange(2025), 'contributions');
    const city = generateCity(input);
    expect(city.buildings.length + city.flatEntityIds.length).toBe(365);
    expect(city.labels).toHaveLength(12);

    const rects = city.buildings.map(footprint);
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
    }
    const roads = city.roads.map((r) =>
      r.axis === 'x'
        ? rectFromCenter(r.x, r.z, r.length, r.width)
        : rectFromCenter(r.x, r.z, r.width, r.length),
    );
    for (const b of city.buildings) {
      expect(rectContains(b.lot, footprint(b))).toBe(true);
      for (const road of roads) expect(rectsOverlap(b.lot, road)).toBe(false);
    }
  });

  it('lays months out in rows of six consecutive months', () => {
    const data = createSampleContributions();
    const { input } = contributionsToCityInput(data, { from: data.from, to: data.to }, 'commits');
    const city = generateCity(input);
    const label = (key: string) => city.labels.find((l) => l.key === key)!;
    // January → June share a street, July starts the next row, January 2026 the third.
    expect(Math.abs(label('2025-06').z - label('2025-01').z)).toBeLessThan(1);
    expect(label('2025-06').x).toBeGreaterThan(label('2025-01').x);
    expect(label('2025-07').z).toBeGreaterThan(label('2025-01').z);
    expect(label('2026-01').z).toBeGreaterThan(label('2025-07').z);
  });

  it('supports single-month ranges', () => {
    const data = createSampleContributions();
    const { input } = contributionsToCityInput(data, monthRange(2026, 2), 'weighted');
    const city = generateCity(input);
    expect(city.labels.map((l) => l.text)).toEqual(['March 2026']);
    expect(city.buildings.length + city.flatEntityIds.length).toBe(31);
  });

  it('is deterministic', () => {
    const data = createSampleContributions();
    const a = generateCity(contributionsToCityInput(data, yearRange(2026), 'contributions').input);
    const b = generateCity(contributionsToCityInput(data, yearRange(2026), 'contributions').input);
    expect(a).toEqual(b);
  });
});
