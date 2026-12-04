'use client';

import { useMemo, type ReactNode } from 'react';
import { generateCity } from '@/engine/generation/generate-city';
import { MONTH_NAMES, formatDay } from '@/features/daily-skyline/calendar';
import { DAILY_METRICS, METRIC_INFO, type DailyMetric } from '@/features/daily-skyline/metrics';
import { dailyStats } from '@/features/daily-skyline/stats';
import {
  MONTH_COLORS,
  clampRange,
  contributionsToCityInput,
  monthRange,
  yearRange,
  yearsIn,
  type DateRange,
} from '@/features/daily-skyline/to-city-input';
import { useVisualizationStore } from '@/stores/visualization-store';
import type { ContributionDataset } from '@/types/contributions';
import { formatCount } from '@/utils/format';
import { DayPanel } from '../panels/DayPanel';
import { Label, Panel, SegmentedControl } from '../ui/primitives';
import { CityShell, type CityMode } from './CityShell';

/** The last twelve whole calendar months of data. */
const recentRange = (dataset: ContributionDataset): DateRange => {
  const year = Number(dataset.to.slice(0, 4));
  const month = Number(dataset.to.slice(5, 7)) - 1;
  const startMonth = (month + 1) % 12;
  const startYear = month === 11 ? year : year - 1;
  return { from: `${startYear}-${String(startMonth + 1).padStart(2, '0')}-01`, to: dataset.to };
};

const sameRange = (a: DateRange, b: DateRange) => a.from === b.from && a.to === b.to;

const selectClass =
  'rounded-lg border border-black/10 bg-white/70 px-2 py-1 text-xs font-medium dark:border-white/10 dark:bg-zinc-900/80';

const RangePicker = ({
  dataset,
  range,
  onChange,
}: {
  dataset: ContributionDataset;
  range: DateRange;
  onChange: (range: DateRange | null) => void;
}) => {
  const years = yearsIn(dataset);
  const all = { from: dataset.from, to: dataset.to };
  const year = years.find((y) => {
    const r = clampRange(dataset, yearRange(y));
    return range.from >= r.from && range.to <= r.to && range.from.slice(0, 4) === String(y);
  });
  const monthMatch =
    year !== undefined
      ? MONTH_NAMES.findIndex((_, m) => sameRange(clampRange(dataset, monthRange(year, m)), range))
      : -1;

  let mode = 'custom';
  if (sameRange(range, recentRange(dataset))) mode = 'recent';
  else if (sameRange(range, all)) mode = 'all';
  else if (year !== undefined && (monthMatch >= 0 || sameRange(range, clampRange(dataset, yearRange(year)))))
    mode = `year:${year}`;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Date range"
        className={selectClass}
        value={mode}
        onChange={(e) => {
          const v = e.target.value;
          if (v === 'recent') onChange(null);
          else if (v === 'all') onChange(all);
          else if (v.startsWith('year:')) onChange(clampRange(dataset, yearRange(Number(v.slice(5)))));
          else onChange(range);
        }}
      >
        <option value="recent">Last 12 months</option>
        <option value="all">All history</option>
        {years.map((y) => (
          <option key={y} value={`year:${y}`}>
            {y}
          </option>
        ))}
        <option value="custom">Custom range…</option>
      </select>

      {mode.startsWith('year:') && year !== undefined && (
        <select
          aria-label="Month"
          className={selectClass}
          value={monthMatch}
          onChange={(e) => {
            const m = Number(e.target.value);
            onChange(clampRange(dataset, m < 0 ? yearRange(year) : monthRange(year, m)));
          }}
        >
          <option value={-1}>Whole year</option>
          {MONTH_NAMES.map((name, m) => {
            const r = monthRange(year, m);
            const available = r.to >= dataset.from && r.from <= dataset.to;
            return (
              <option key={name} value={m} disabled={!available}>
                {name}
              </option>
            );
          })}
        </select>
      )}

      {mode === 'custom' && (
        <span className="flex items-center gap-1 text-xs">
          <input
            type="date"
            aria-label="From"
            className={selectClass}
            min={dataset.from}
            max={range.to}
            value={range.from}
            onChange={(e) => e.target.value && onChange({ from: e.target.value, to: range.to })}
          />
          <span className="text-zinc-500">→</span>
          <input
            type="date"
            aria-label="To"
            className={selectClass}
            min={range.from}
            max={dataset.to}
            value={range.to}
            onChange={(e) => e.target.value && onChange({ from: range.from, to: e.target.value })}
          />
        </span>
      )}
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div>
    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</div>
    <div className="text-sm font-semibold tabular-nums">{value}</div>
  </div>
);

/** Daily Contribution Skyline: one calendar day = one lot. */
export const DailySkylineExperience = ({
  dataset,
  modeLinks,
  avatarUrl = null,
  account,
}: {
  dataset: ContributionDataset;
  modeLinks: Record<CityMode, string>;
  avatarUrl?: string | null;
  account?: ReactNode;
}) => {
  const metric = useVisualizationStore((s) => s.dailyMetric);
  const setMetric = useVisualizationStore((s) => s.setDailyMetric);
  const storedRange = useVisualizationStore((s) => s.dailyRange);
  const setRange = useVisualizationStore((s) => s.setDailyRange);
  const selectedId = useVisualizationStore((s) => s.selectedId);
  const select = useVisualizationStore((s) => s.select);
  const requestCamera = useVisualizationStore((s) => s.requestCamera);

  // A metric that needs the breakdown cannot be used when the provider did not report it.
  const effectiveMetric: DailyMetric = dataset.breakdownAvailable ? metric : 'contributions';
  const range = clampRange(dataset, storedRange ?? recentRange(dataset));

  const mapping = useMemo(
    () => contributionsToCityInput(dataset, range, effectiveMetric),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataset, range.from, range.to, effectiveMetric],
  );
  const city = useMemo(() => generateCity(mapping.input), [mapping]);
  const stats = useMemo(
    () => dailyStats([...mapping.dayById.values()], effectiveMetric),
    [mapping, effectiveMetric],
  );

  const building = selectedId ? city.buildings.find((b) => b.id === selectedId) : undefined;
  const day = selectedId ? mapping.dayById.get(selectedId) : undefined;
  const unit = METRIC_INFO[effectiveMetric].label.toLowerCase();

  return (
    <CityShell
      city={city}
      mode="daily"
      modeLinks={modeLinks}
      account={account}
      developer={{
        login: dataset.login,
        displayName: dataset.displayName,
        source: dataset.source,
        avatarUrl,
      }}
      summary={`${formatDay(range.from, 'short')} – ${formatDay(range.to, 'short')}`}
      controls={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Height metric"
            options={DAILY_METRICS.map((m) => ({
              value: m,
              label: METRIC_INFO[m].label,
              title: METRIC_INFO[m].description,
            }))}
            value={effectiveMetric}
            onChange={(m) => (dataset.breakdownAvailable || m === 'contributions' ? setMetric(m) : undefined)}
            size="sm"
          />
          <RangePicker dataset={dataset} range={range} onChange={setRange} />
        </div>
      }
      legend={
        <Panel className="max-h-[50vh] w-[min(18rem,calc(100vw-1rem))] space-y-3 overflow-y-auto p-3">
          <div>
            <Label>{METRIC_INFO[effectiveMetric].label}</Label>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {METRIC_INFO[effectiveMetric].description}
            </p>
            {!dataset.breakdownAvailable && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-300">
                Per-day commit breakdown is not available for this profile, so only contributions can be
                shown.
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Active days" value={`${stats.activeDays}/${stats.days}`} />
            <Stat label={`Total ${unit}`} value={formatCount(stats.total)} />
            <Stat label="Longest streak" value={`${stats.longestStreak} d`} />
          </div>
          {stats.best && (
            <button
              type="button"
              className="w-full rounded-lg bg-black/[0.03] px-3 py-2 text-left text-xs hover:bg-black/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              onClick={() => {
                const id = `day-${stats.best!.date}`;
                const b = city.buildings.find((x) => x.id === id);
                if (!b) return;
                select(id);
                requestCamera('inspect', b.index);
              }}
            >
              <span className="text-zinc-500">Busiest day: </span>
              <span className="font-semibold">{formatDay(stats.best.date, 'short')}</span>
              <span className="text-zinc-500">
                {' '}
                · {formatCount(stats.best.value)} {unit} →
              </span>
            </button>
          )}
          <div className="flex items-center justify-between gap-1" aria-label="Month colours">
            {MONTH_NAMES.map((name, i) => (
              <span
                key={name}
                title={name}
                className="h-1.5 flex-1 rounded-full"
                style={{ background: MONTH_COLORS[i] }}
              />
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Each block is a month: columns are weeks, rows run Monday → Sunday. Lawn = no activity.
            {mapping.unavailableDays > 0 &&
              ` ${mapping.unavailableDays} days lack this metric and are shown flat.`}
          </p>
        </Panel>
      }
      detail={
        building && day ? (
          <DayPanel
            day={day}
            building={building}
            metric={effectiveMetric}
            login={dataset.login}
            source={dataset.source}
            onClose={() => select(null)}
            onInspect={() => requestCamera('inspect', building.index)}
          />
        ) : null
      }
    />
  );
};
