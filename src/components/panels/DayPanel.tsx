'use client';

import { FAMILY_LABELS } from '@/engine/architecture/family-labels';
import type { BuildingModel } from '@/engine/core/types';
import { formatDay } from '@/features/daily-skyline/calendar';
import { METRIC_INFO, metricValue, type DailyMetric } from '@/features/daily-skyline/metrics';
import type { DailyActivity } from '@/types/contributions';
import type { DataSource } from '@/types/repository';
import { formatCount, formatMetres } from '@/utils/format';
import { Badge, Button, Label, Panel } from '../ui/primitives';

interface DayPanelProps {
  day: DailyActivity;
  building: BuildingModel;
  metric: DailyMetric;
  login: string;
  source: DataSource;
  onClose: () => void;
  onInspect: () => void;
}

const Row = ({ label, value }: { label: string; value: number | null }) => (
  <div className="flex items-center justify-between rounded-lg bg-black/[0.03] px-3 py-1.5 text-sm dark:bg-white/[0.04]">
    <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
    <span className="font-semibold tabular-nums">{formatCount(value)}</span>
  </div>
);

/** Inspection panel for one day of the daily skyline. */
export const DayPanel = ({ day, building, metric, login, source, onClose, onInspect }: DayPanelProps) => {
  const value = metricValue(day, metric);
  // GitHub's own activity view for a single day.
  const activityUrl =
    source === 'sample' ? null : `https://github.com/${login}?tab=overview&from=${day.date}&to=${day.date}`;

  return (
    <Panel className="flex max-h-full w-full flex-col overflow-hidden sm:w-[360px]">
      <div className="flex items-start justify-between gap-3 border-b border-black/5 p-4 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{formatDay(day.date)}</h2>
            {source === 'sample' && <Badge tone="amber">Sample</Badge>}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {formatCount(value)} {METRIC_INFO[metric].label.toLowerCase()}
          </p>
        </div>
        <Button onClick={onClose} aria-label="Close day details" className="-mr-1 px-2">
          ✕
        </Button>
      </div>

      <div className="space-y-4 overflow-y-auto p-4">
        <div className="rounded-xl border border-black/5 p-3 dark:border-white/10">
          <Label>Building</Label>
          <div className="mt-1 text-sm font-medium">
            {FAMILY_LABELS[building.family]}
            {building.landmark && <span className="ml-2 text-amber-600 dark:text-amber-300">★ Top day</span>}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {formatMetres(building.height)} tall from {formatCount(value)}{' '}
            {METRIC_INFO[metric].label.toLowerCase()} (log scale across the selected range). Days without
            activity are flat lawn.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label>Activity</Label>
          <Row label="Contributions (calendar)" value={day.contributions} />
          <Row label="Commits" value={day.commits} />
          <Row label="Pull requests" value={day.pullRequests} />
          <Row label="Issues" value={day.issues} />
          <Row label="Reviews" value={day.reviews} />
          {day.commits !== null &&
            day.contributions >
              (day.commits ?? 0) + (day.pullRequests ?? 0) + (day.issues ?? 0) + (day.reviews ?? 0) && (
              <p className="pt-1 text-[11px] leading-relaxed text-zinc-500">
                The calendar count is higher than the breakdown: it can include contributions GitHub does not
                itemise, such as private ones.
              </p>
            )}
        </div>

        <div className="space-y-1.5">
          <Label>Repositories</Label>
          {day.repositories === null ? (
            <p className="text-sm text-zinc-500">Not reported for this day.</p>
          ) : day.repositories.length === 0 ? (
            <p className="text-sm text-zinc-500">No commits on this day.</p>
          ) : (
            <ul className="space-y-1">
              {day.repositories.map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-2 text-sm">
                  {source === 'sample' ? (
                    <span className="truncate">{r.name}</span>
                  ) : (
                    <a
                      href={`https://github.com/${r.name}/commits?since=${day.date}T00:00:00Z&until=${day.date}T23:59:59Z`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate hover:underline"
                    >
                      {r.name}
                    </a>
                  )}
                  {r.private && (
                    <span className="shrink-0 rounded-full bg-amber-400/15 px-1.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      Private
                    </span>
                  )}
                  <span className="ml-auto shrink-0 text-xs text-zinc-500 tabular-nums">
                    {r.commits} commit{r.commits === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex gap-2 border-t border-black/5 p-3 dark:border-white/10">
        <Button variant="outline" className="flex-1" onClick={onInspect}>
          Inspect building
        </Button>
        {activityUrl ? (
          <a
            href={activityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center rounded-xl bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Activity on GitHub ↗
          </a>
        ) : (
          <Button variant="primary" className="flex-1" disabled title="Sample data has no GitHub activity">
            No GitHub page
          </Button>
        )}
      </div>
    </Panel>
  );
};
