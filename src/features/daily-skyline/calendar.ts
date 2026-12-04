/**
 * Calendar helpers on plain `YYYY-MM-DD` strings, always in UTC so a date
 * never shifts with the viewer's time zone. Weeks start on Monday.
 */

const DAY_MS = 86_400_000;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const toDate = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
export const toDay = (date: Date): string => date.toISOString().slice(0, 10);
export const addDays = (day: string, days: number): string =>
  toDay(new Date(toDate(day).getTime() + days * DAY_MS));
export const daysBetween = (from: string, to: string): number =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (day: string): number => (toDate(day).getUTCDay() + 6) % 7;

export const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

export const monthKey = (year: number, month: number): string =>
  `${year}-${String(month + 1).padStart(2, '0')}`;

export interface MonthBlock {
  key: string;
  year: number;
  /** 0-based month. */
  month: number;
  /** Number of Monday-start week columns the month touches (4–6). */
  columns: number;
  /** Weekday index of the 1st, i.e. the empty cells before it in the first column. */
  offset: number;
}

export const monthBlock = (year: number, month: number): MonthBlock => {
  const offset = weekdayIndex(`${monthKey(year, month)}-01`);
  return {
    key: monthKey(year, month),
    year,
    month,
    columns: Math.ceil((offset + daysInMonth(year, month)) / 7),
    offset,
  };
};

/** Column (week) and row (weekday) of a day inside its month block. */
export const slotInMonth = (day: string): { block: string; column: number; row: number } => {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7)) - 1;
  const date = Number(day.slice(8, 10));
  const { offset, key } = monthBlock(year, month);
  const index = offset + date - 1;
  return { block: key, column: Math.floor(index / 7), row: index % 7 };
};

/** Every month touched by [from, to], in order. */
export const monthsBetween = (from: string, to: string): MonthBlock[] => {
  const months: MonthBlock[] = [];
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7)) - 1;
  const endYear = Number(to.slice(0, 4));
  const endMonth = Number(to.slice(5, 7)) - 1;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(monthBlock(year, month));
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return months;
};

export const formatDay = (day: string, style: 'long' | 'short' = 'long'): string =>
  new Intl.DateTimeFormat('en', {
    weekday: style === 'long' ? 'long' : 'short',
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(toDate(day));
