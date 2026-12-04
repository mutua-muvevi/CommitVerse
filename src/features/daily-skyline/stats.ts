import type { DailyActivity } from '@/types/contributions';
import { addDays } from './calendar';
import { metricValue, type DailyMetric } from './metrics';

export interface DailyStats {
  days: number;
  activeDays: number;
  total: number;
  best: { date: string; value: number } | null;
  /** Longest run of consecutive days with activity. */
  longestStreak: number;
}

/** Summary statistics for the days in range, for the selected metric. */
export const dailyStats = (days: readonly DailyActivity[], metric: DailyMetric): DailyStats => {
  let activeDays = 0;
  let total = 0;
  let best: DailyStats['best'] = null;
  let longestStreak = 0;
  let streak = 0;
  let previous: string | null = null;

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  for (const day of sorted) {
    const value = metricValue(day, metric) ?? 0;
    const consecutive = previous !== null && addDays(previous, 1) === day.date;
    if (value > 0) {
      activeDays += 1;
      total += value;
      if (!best || value > best.value) best = { date: day.date, value };
      streak = consecutive ? streak + 1 : 1;
      longestStreak = Math.max(longestStreak, streak);
    } else {
      streak = 0;
    }
    previous = day.date;
  }

  return { days: sorted.length, activeDays, total, best, longestStreak };
};
