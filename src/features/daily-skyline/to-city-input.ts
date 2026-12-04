import type { ArchitecturalFamily, CityEntityInput, CityInput, SlotBlockInput } from '@/engine/core/types';
import type { ContributionDataset, DailyActivity } from '@/types/contributions';
import { MONTH_NAMES, formatDay, monthsBetween, slotInMonth } from './calendar';
import { metricValue, type DailyMetric } from './metrics';

/**
 * Daily Contribution Skyline mapping: one calendar day = one lot.
 *
 * - Each month is a city block; its columns are Monday-start weeks and its
 *   rows are the weekdays Monday → Sunday, like a wall calendar.
 * - Months follow each other along a street, six to a row (half-years).
 * - A day with no activity (metric = 0) is flat lawn. Any activity builds a
 *   building, taller with more activity, on one scale for the selected range.
 * - Days outside the range or after the data was fetched get no lot at all.
 */

export interface DateRange {
  /** Inclusive, YYYY-MM-DD. */
  from: string;
  to: string;
}

/** Seasonal palette: one colour per month, so the calendar reads at a glance. */
export const MONTH_COLORS = [
  '#7fb6ff',
  '#94c5ff',
  '#7fe0a6',
  '#5ccf8a',
  '#a9e46d',
  '#f2d24c',
  '#f7b43b',
  '#f59a45',
  '#ea814c',
  '#d9664d',
  '#b98d6e',
  '#a9c6ec',
] as const;

const WEEKDAY_FAMILIES: readonly ArchitecturalFamily[] = [
  'glass-tower',
  'commercial',
  'tapered',
  'stepped',
  'twisting',
];
const WEEKEND_FAMILIES: readonly ArchitecturalFamily[] = ['residential', 'podium-tower', 'curved'];

/** Shorter, more slender towers than the repository city: lots are 14 m apart. */
/** Month blocks per street row. */
export const MONTHS_PER_ROW = 6;

export const DAILY_HEIGHT_SCALE = { minHeight: 8, maxHeight: 130, zeroIsFlat: true } as const;

export const clampRange = (dataset: ContributionDataset, range: DateRange): DateRange => ({
  from: range.from < dataset.from ? dataset.from : range.from,
  to: range.to > dataset.to ? dataset.to : range.to,
});

export interface DailyCityInput {
  input: CityInput;
  dayById: Map<string, DailyActivity>;
  /** Maximum metric value in the range (the top of the height scale). */
  maxValue: number;
  /** Days in range whose metric could not be computed (shown flat and flagged). */
  unavailableDays: number;
}

export const dayEntityId = (date: string): string => `day-${date}`;

export const contributionsToCityInput = (
  dataset: ContributionDataset,
  requested: DateRange,
  metric: DailyMetric,
): DailyCityInput => {
  const range = clampRange(dataset, requested);
  const days = dataset.days.filter((d) => d.date >= range.from && d.date <= range.to);
  const months = range.from <= range.to ? monthsBetween(range.from, range.to) : [];
  // Rows of six consecutive months (half-years): a year forms a compact two-row city.
  const monthIndex = (m: { year: number; month: number }) => m.year * 12 + m.month;
  const firstMonth = months[0] ? monthIndex(months[0]) : 0;

  const blocks: SlotBlockInput[] = months.map((m) => ({
    key: m.key,
    label: `${MONTH_NAMES[m.month]} ${m.year}`,
    band: Math.floor((monthIndex(m) - firstMonth) / MONTHS_PER_ROW),
    columns: m.columns,
    rows: 7,
    districtKey: `month-${m.month}`,
  }));

  const values = days.map((d) => metricValue(d, metric));
  const maxValue = values.reduce<number>((m, v) => Math.max(m, v ?? 0), 0);
  const dayById = new Map<string, DailyActivity>();
  let unavailableDays = 0;

  const entities: CityEntityInput[] = days.map((day, i) => {
    const value = values[i] ?? null;
    if (value === null) unavailableDays += 1;
    const id = dayEntityId(day.date);
    dayById.set(id, day);
    const slot = slotInMonth(day.date);
    const weekend = slot.row >= 5;
    return {
      id,
      label: `${formatDay(day.date, 'short')} · ${value ?? 'n/a'}`,
      districtKey: `month-${Number(day.date.slice(5, 7)) - 1}`,
      magnitude: value ?? 0,
      scale: 1,
      activity: maxValue > 0 ? Math.sqrt((value ?? 0) / maxValue) : 0,
      complexity: Math.min(1, (day.repositories?.length ?? 0) / 4),
      preferredFamilies: weekend ? WEEKEND_FAMILIES : WEEKDAY_FAMILIES,
      slot,
    };
  });

  return {
    input: {
      seed: `${dataset.source}:${dataset.login}:daily`,
      districts: MONTH_NAMES.map((name, i) => ({ key: `month-${i}`, label: name, color: MONTH_COLORS[i]! })),
      entities,
      heightScale: DAILY_HEIGHT_SCALE,
      layout: { kind: 'slots', blocks },
    },
    dayById,
    maxValue,
    unavailableDays,
  };
};

/** Range presets offered by the UI. */
export const yearsIn = (dataset: ContributionDataset): number[] => {
  const first = Number(dataset.from.slice(0, 4));
  const last = Number(dataset.to.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
};

export const yearRange = (year: number): DateRange => ({ from: `${year}-01-01`, to: `${year}-12-31` });

export const monthRange = (year: number, month: number): DateRange => {
  const mm = String(month + 1).padStart(2, '0');
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, '0')}` };
};
