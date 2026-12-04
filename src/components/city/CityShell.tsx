'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CameraPreset } from '@/engine/camera/presets';
import type { CityModel } from '@/engine/core/types';
import { useVisualizationStore } from '@/stores/visualization-store';
import type { DataSource } from '@/types/repository';
import { CameraBar } from '../navigation/CameraBar';
import { ConnectPrivateLink } from '../navigation/AccountControls';
import { CreatorCredit } from '../navigation/CreatorCredit';
import { SettingsPanel } from '../panels/SettingsPanel';
import { Badge, Button, Panel } from '../ui/primitives';

const CityScene = dynamic(() => import('@/engine/core/CityScene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-400">Generating city…</div>
  ),
});

export type CityMode = 'repositories' | 'daily';

export interface CityShellProps {
  city: CityModel;
  mode: CityMode;
  /** Links to the same developer's other modes. */
  modeLinks: Record<CityMode, string>;
  developer: { login: string; displayName: string | null; source: DataSource; avatarUrl?: string | null };
  /** Short summary next to the developer name, e.g. "54 repositories". */
  summary: string;
  /** Mode-specific controls in the top bar. */
  controls?: ReactNode;
  /** Bottom-left panel (legend, statistics). */
  legend?: ReactNode;
  /** Detail panel for the selected building, if any. */
  detail?: ReactNode;
  /** Account controls (signed-in pages). Public pages show "Connect private repositories". */
  account?: ReactNode;
}

const useThemeClass = (theme: 'dark' | 'light') => {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
};

/** True on phones and small tablets (also used to start with lighter rendering). */
const isCompactDevice = () =>
  window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(pointer: coarse)').matches;

/**
 * Initial view settings, read once on load:
 * - phones, touch devices and low-core machines start on the low preset;
 * - the URL can override, e.g. `?time=night&quality=high`, so a look can be shared.
 */
const useInitialViewOptions = (onCompact: () => void) => {
  const setTimeOfDay = useVisualizationStore((s) => s.setTimeOfDay);
  const setQuality = useVisualizationStore((s) => s.setQuality);
  useEffect(() => {
    const compact = isCompactDevice();
    if (compact || (navigator.hardwareConcurrency ?? 8) <= 4) setQuality('low');
    if (compact) onCompact();
    const params = new URLSearchParams(window.location.search);
    const time = params.get('time');
    const quality = params.get('quality');
    if (time === 'day' || time === 'dusk' || time === 'night') setTimeOfDay(time);
    if (quality === 'low' || quality === 'medium' || quality === 'high') setQuality(quality);
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};

const MODE_LABELS: Record<CityMode, string> = { repositories: 'Repositories', daily: 'Daily' };

/**
 * The frame every CommitVerse city is shown in: full-screen 3D viewport,
 * floating top bar, settings, camera presets, legend and detail slots.
 */
export const CityShell = ({
  city,
  mode,
  modeLinks,
  developer,
  summary,
  controls,
  legend,
  detail,
  account,
}: CityShellProps) => {
  const store = useVisualizationStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(true);
  useThemeClass(store.theme);
  // On small screens the legend starts collapsed so the city gets the screen.
  useInitialViewOptions(() => setLegendOpen(false));

  const { resetView } = store;
  useEffect(() => resetView(), [city.seed, resetView]);

  const indexById = useMemo(() => new Map(city.buildings.map((b) => [b.id, b.index])), [city]);
  const indexOf = (id: string | null) => (id === null ? null : (indexById.get(id) ?? null));
  const selectedIndex = indexOf(store.selectedId);
  const hoveredIndex = indexOf(store.hoveredId);
  const idOf = (i: number | null) => (i === null ? null : (city.buildings[i]?.id ?? null));

  const onView = (preset: CameraPreset) =>
    store.requestCamera(preset, preset === 'inspect' ? (selectedIndex ?? undefined) : undefined);

  const modeNav = (
    <nav aria-label="Visualisation mode" className="inline-flex rounded-xl bg-black/5 p-0.5 dark:bg-white/5">
      {(Object.keys(MODE_LABELS) as CityMode[]).map((m) => (
        <Link
          key={m}
          href={modeLinks[m]}
          aria-current={m === mode ? 'page' : undefined}
          className={
            m === mode
              ? 'rounded-[10px] bg-white px-2.5 py-1 text-xs font-medium text-zinc-900 shadow-sm dark:bg-white/15 dark:text-white'
              : 'rounded-[10px] px-2.5 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
          }
        >
          {MODE_LABELS[m]}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="fixed inset-0 overflow-hidden bg-zinc-950">
      {/* touch-action: none hands every touch gesture to the 3D camera instead of the page. */}
      <div className="absolute inset-0 isolate touch-none" data-testid="city-viewport">
        <CityScene
          city={city}
          quality={store.quality}
          timeOfDay={store.timeOfDay}
          selectedIndex={selectedIndex}
          hoveredIndex={hoveredIndex}
          hiddenDistricts={store.hiddenDistricts}
          showLabels={store.showLabels}
          cameraCommand={store.cameraCommand}
          onHover={(i) => store.hover(idOf(i))}
          onSelect={(i) => store.select(idOf(i))}
          onPerformanceFallback={() => {
            // Step down one preset when the GPU cannot keep up.
            if (store.quality === 'high') store.setQuality('medium');
            else if (store.quality === 'medium') store.setQuality('low');
          }}
          onInspect={(i) => {
            store.select(idOf(i));
            store.requestCamera('inspect', i);
          }}
        />
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2 sm:p-4">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <Panel className="flex max-w-[calc(100vw-4.5rem)] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:gap-x-4 sm:px-4 sm:py-2.5">
              <Link href="/" className="text-base font-semibold tracking-tight">
                Commit<span className="text-amber-500 dark:text-amber-300">Verse</span>
              </Link>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                {developer.avatarUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={developer.avatarUrl} alt="" className="size-6 shrink-0 rounded-full" />
                )}
                <span className="truncate font-medium">{developer.displayName ?? developer.login}</span>
                <span className="hidden truncate text-zinc-500 lg:inline">{summary}</span>
                {developer.source === 'sample' && (
                  <Badge tone="amber">
                    <span title="Fictional data, generated for demonstration">Sample</span>
                  </Badge>
                )}
              </div>
              {modeNav}
              {controls && <div className="hidden md:contents">{controls}</div>}
              {account ?? <ConnectPrivateLink className="max-md:hidden" />}
              {controls && (
                <Button
                  className="px-2 py-1 text-xs md:hidden"
                  aria-expanded={optionsOpen}
                  onClick={() => setOptionsOpen((o) => !o)}
                >
                  {optionsOpen ? 'Close' : 'Options'}
                </Button>
              )}
            </Panel>
            {controls && optionsOpen && (
              <Panel className="flex max-w-[calc(100vw-1rem)] flex-wrap items-center gap-2 p-2 md:hidden">
                <span className="w-full text-xs text-zinc-500">{summary}</span>
                {controls}
                {!account && <ConnectPrivateLink />}
              </Panel>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2 sm:gap-3">
            <Panel className="p-1">
              <Button
                aria-expanded={settingsOpen}
                aria-label="Scene settings"
                onClick={() => setSettingsOpen((o) => !o)}
                className="px-2"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden
                >
                  <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
                  <circle cx="16" cy="7" r="2" />
                  <circle cx="10" cy="17" r="2" />
                </svg>
              </Button>
            </Panel>
            {settingsOpen && (
              <SettingsPanel
                timeOfDay={store.timeOfDay}
                quality={store.quality}
                theme={store.theme}
                showLabels={store.showLabels}
                onTimeOfDay={store.setTimeOfDay}
                onQuality={store.setQuality}
                onTheme={store.setTheme}
                onShowLabels={store.setShowLabels}
              />
            )}
          </div>
        </div>

        {/* Details: a bottom sheet on phones, a side panel from tablets up. */}
        {detail && (
          <div className="pointer-events-none fixed inset-x-2 bottom-2 flex max-h-[58vh] sm:absolute sm:inset-x-auto sm:top-24 sm:right-4 sm:bottom-28 sm:max-h-none">
            {detail}
          </div>
        )}

        <div className={`flex items-end justify-between gap-3 ${detail ? 'max-sm:hidden' : ''}`}>
          <div className="flex max-w-[calc(100vw-1rem)] flex-col items-start gap-2">
            {legendOpen && legend}
            {legend && (
              <Panel className="p-1">
                <Button
                  onClick={() => setLegendOpen((o) => !o)}
                  aria-expanded={legendOpen}
                  className="text-xs"
                >
                  {legendOpen ? 'Hide panel' : 'Show panel'}
                </Button>
              </Panel>
            )}
          </div>
          <div
            className={`absolute right-2 bottom-2 sm:right-auto sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2 ${legendOpen && legend ? 'max-md:hidden' : ''}`}
          >
            <CameraBar canInspect={selectedIndex !== null} onView={onView} />
          </div>
          <Panel className="hidden px-3 py-1.5 text-xs lg:block">
            <CreatorCredit />
          </Panel>
        </div>
      </div>
    </div>
  );
};
