'use client';

import { FAMILY_LABELS } from '@/engine/architecture/family-labels';
import type { BuildingModel } from '@/engine/core/types';
import type { RepositoryMetrics } from '@/features/repository-skyline/to-city-input';
import type { DataSource, RepositorySummary } from '@/types/repository';
import { formatCount, formatDate, formatMetres, formatRelative, formatSize } from '@/utils/format';
import { Badge, Button, Label, Panel } from '../ui/primitives';

interface RepositoryPanelProps {
  repository: RepositorySummary;
  building: BuildingModel;
  metrics: RepositoryMetrics;
  source: DataSource;
  referenceDate: string;
  onClose: () => void;
  onInspect: () => void;
}

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="rounded-xl bg-black/[0.03] px-3 py-2 dark:bg-white/[0.04]" title={hint}>
    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</div>
    <div className="text-base font-semibold tabular-nums">{value}</div>
  </div>
);

const LanguageBar = ({ repository }: { repository: RepositorySummary }) => {
  const total = repository.languages.reduce((s, l) => s + l.bytes, 0);
  if (total === 0) return <p className="text-sm text-zinc-500">No language data reported.</p>;
  const sorted = [...repository.languages].sort((a, b) => b.bytes - a.bytes);
  return (
    <div className="space-y-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
        {sorted.map((l) => (
          <div
            key={l.name}
            style={{ width: `${(l.bytes / total) * 100}%`, background: l.color ?? '#9ca3af' }}
            title={`${l.name}: ${((l.bytes / total) * 100).toFixed(1)}%`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
        {sorted.map((l) => (
          <span key={l.name} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: l.color ?? '#9ca3af' }} />
            {l.name}
            <span className="text-zinc-400 tabular-nums">{((l.bytes / total) * 100).toFixed(1)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
};

const WeeklyActivity = ({ weeks }: { weeks: readonly number[] | null }) => {
  if (!weeks) return <p className="text-sm text-zinc-500">Weekly commit activity is not available.</p>;
  const max = Math.max(1, ...weeks);
  const total = weeks.reduce((s, w) => s + w, 0);
  return (
    <div>
      <div
        className="flex h-12 items-end gap-1"
        aria-label={`Commits per week for the last ${weeks.length} weeks`}
      >
        {weeks.map((w, i) => (
          <div
            key={i}
            className="flex-1 rounded-sm bg-amber-400/80 dark:bg-amber-300/80"
            style={{ height: w === 0 ? 2 : `${Math.max(8, (w / max) * 100)}%`, opacity: w === 0 ? 0.25 : 1 }}
            title={`${w} commit${w === 1 ? '' : 's'}`}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
        <span>{weeks.length} weeks ago</span>
        <span>
          {total} commit{total === 1 ? '' : 's'}
        </span>
        <span>this week</span>
      </div>
    </div>
  );
};

/** Inspection panel for a selected repository skyscraper. */
export const RepositoryPanel = ({
  repository,
  building,
  metrics,
  source,
  referenceDate,
  onClose,
  onInspect,
}: RepositoryPanelProps) => (
  <Panel className="flex max-h-full w-full flex-col overflow-hidden sm:w-[380px]">
    <div className="flex items-start justify-between gap-3 border-b border-black/5 p-4 dark:border-white/10">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-lg font-semibold">{repository.name}</h2>
          {source === 'sample' ? (
            <Badge tone="amber">Sample</Badge>
          ) : (
            <Badge tone={repository.visibility === 'private' ? 'amber' : 'neutral'}>
              {repository.visibility === 'private' ? '🔒 Private' : 'Public'}
            </Badge>
          )}
          {repository.isArchived && <Badge>Archived</Badge>}
        </div>
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {repository.owner}/{repository.name}
        </p>
      </div>
      <Button onClick={onClose} aria-label="Close repository details" className="-mr-1 px-2">
        <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
          <path d="M5.3 4.3a1 1 0 0 0-1.4 1.4L8.6 10l-4.7 4.3a1 1 0 1 0 1.4 1.4L10 11.4l4.3 4.3a1 1 0 0 0 1.4-1.4L11.4 10l4.3-4.3a1 1 0 0 0-1.4-1.4L10 8.6 5.3 4.3Z" />
        </svg>
      </Button>
    </div>

    <div className="space-y-5 overflow-y-auto p-4">
      {repository.description && (
        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{repository.description}</p>
      )}

      <div className="rounded-xl border border-black/5 p-3 dark:border-white/10">
        <Label>Building</Label>
        <div className="mt-1 text-sm font-medium">
          {FAMILY_LABELS[building.family]}
          {building.landmark && <span className="ml-2 text-amber-600 dark:text-amber-300">★ Landmark</span>}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          {metrics.heightBasis === 'commits'
            ? `${formatMetres(building.height)} tall, from ${formatCount(repository.totalCommits)} commits (log scale). `
            : 'Commit count unavailable, so it is drawn at the minimum height. '}
          Footprint from repository size ({formatSize(repository.sizeKb)}). Window lights show recent pushes.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Commits"
          value={formatCount(repository.totalCommits)}
          hint="Commits on the default branch"
        />
        <Stat label="Stars" value={formatCount(repository.stars)} />
        <Stat label="Forks" value={formatCount(repository.forks)} />
        <Stat label="Open issues" value={formatCount(repository.openIssues)} />
        <Stat label="Open PRs" value={formatCount(repository.openPullRequests)} />
        <Stat label="Size" value={formatSize(repository.sizeKb)} />
      </div>

      <div className="space-y-2">
        <Label>Languages</Label>
        <LanguageBar repository={repository} />
      </div>

      <div className="space-y-2">
        <Label>Recent activity</Label>
        <WeeklyActivity weeks={repository.recentWeeklyCommits} />
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-zinc-500">Last push</dt>
        <dd className="text-right">
          {formatRelative(repository.pushedAt, referenceDate)}
          <span className="ml-1 text-xs text-zinc-400">({formatDate(repository.pushedAt)})</span>
        </dd>
        <dt className="text-zinc-500">Last updated</dt>
        <dd className="text-right">{formatDate(repository.updatedAt)}</dd>
        <dt className="text-zinc-500">Created</dt>
        <dd className="text-right">{formatDate(repository.createdAt)}</dd>
      </dl>
    </div>

    <div className="flex gap-2 border-t border-black/5 p-3 dark:border-white/10">
      <Button variant="outline" className="flex-1" onClick={onInspect}>
        Inspect building
      </Button>
      {repository.url ? (
        <a
          href={repository.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center rounded-xl bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Open on GitHub ↗
        </a>
      ) : (
        <Button
          variant="primary"
          className="flex-1"
          disabled
          title="Sample repositories are fictional and have no GitHub page"
        >
          No GitHub page
        </Button>
      )}
    </div>
  </Panel>
);
