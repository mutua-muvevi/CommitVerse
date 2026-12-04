'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { CameraPreset } from '@/engine/camera/presets';
import { generateCity } from '@/engine/generation/generate-city';
import { GROUPINGS, type Grouping } from '@/features/repository-skyline/districts';
import { repositoriesToCityInput } from '@/features/repository-skyline/to-city-input';
import { useVisualizationStore } from '@/stores/visualization-store';
import type { DeveloperDataset } from '@/types/repository';
import { CameraBar } from '../navigation/CameraBar';
import { CreatorCredit } from '../navigation/CreatorCredit';
import { DistrictLegend } from '../panels/DistrictLegend';
import { RepositoryPanel } from '../panels/RepositoryPanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { Badge, Button, Panel, SegmentedControl } from '../ui/primitives';

const CityScene = dynamic(() => import('@/engine/core/CityScene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-400">Generating city…</div>
  ),
});

const GROUPING_LABELS: Record<Grouping, string> = { technology: 'By technology', activity: 'By activity' };

const useThemeClass = (theme: 'dark' | 'light') => {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
};

/** Repository Skyline: one repository = one skyscraper. */
export const RepositorySkylineExperience = ({ dataset }: { dataset: DeveloperDataset }) => {
  const store = useVisualizationStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(true);
  useThemeClass(store.theme);

  const mapping = useMemo(() => repositoriesToCityInput(dataset, store.grouping), [dataset, store.grouping]);
  const city = useMemo(() => generateCity(mapping.input), [mapping]);
  const indexById = useMemo(() => new Map(city.buildings.map((b) => [b.id, b.index])), [city]);

  const selectedIndex = store.selectedId === null ? null : (indexById.get(store.selectedId) ?? null);
  const hoveredIndex = store.hoveredId === null ? null : (indexById.get(store.hoveredId) ?? null);
  const selectedBuilding = selectedIndex === null ? null : city.buildings[selectedIndex];
  const selectedRepo = store.selectedId ? mapping.repositoryById.get(store.selectedId) : undefined;
  const selectedMetrics = store.selectedId ? mapping.metricsById.get(store.selectedId) : undefined;

  const onView = (preset: CameraPreset) =>
    store.requestCamera(preset, preset === 'inspect' ? (selectedIndex ?? undefined) : undefined);

  return (
    <div className="fixed inset-0 overflow-hidden bg-zinc-950">
      <div className="absolute inset-0 isolate" data-testid="city-viewport">
        <CityScene
          city={city}
          quality={store.quality}
          timeOfDay={store.timeOfDay}
          selectedIndex={selectedIndex}
          hoveredIndex={hoveredIndex}
          hiddenDistricts={store.hiddenDistricts}
          showLabels={store.showLabels}
          cameraCommand={store.cameraCommand}
          onHover={(i) => store.hover(i === null ? null : (city.buildings[i]?.id ?? null))}
          onSelect={(i) => store.select(i === null ? null : (city.buildings[i]?.id ?? null))}
          onPerformanceFallback={() => {
            // Step down one preset when the GPU cannot keep up.
            if (store.quality === 'high') store.setQuality('medium');
            else if (store.quality === 'medium') store.setQuality('low');
          }}
          onInspect={(i) => {
            store.select(city.buildings[i]?.id ?? null);
            store.requestCamera('inspect', i);
          }}
        />
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
        {/* Top row */}
        <div className="flex items-start justify-between gap-3">
          <Panel className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
            <Link href="/" className="text-base font-semibold tracking-tight">
              Commit<span className="text-amber-500 dark:text-amber-300">Verse</span>
            </Link>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">{dataset.displayName ?? dataset.login}</span>
              <span className="text-zinc-500">{city.buildings.length} repositories</span>
              {dataset.source === 'sample' && (
                <Badge tone="amber">
                  <span title="Fictional repositories and statistics, generated for demonstration">
                    Sample data
                  </span>
                </Badge>
              )}
            </div>
            <SegmentedControl
              label="District grouping"
              options={GROUPINGS.map((g) => ({ value: g, label: GROUPING_LABELS[g] }))}
              value={store.grouping}
              onChange={store.setGrouping}
              size="sm"
            />
          </Panel>

          <div className="flex flex-col items-end gap-3">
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

        {/* Repository details */}
        {selectedRepo && selectedBuilding && selectedMetrics && (
          <div className="pointer-events-none absolute top-20 right-3 bottom-28 flex sm:right-4">
            <RepositoryPanel
              repository={selectedRepo}
              building={selectedBuilding}
              metrics={selectedMetrics}
              source={dataset.source}
              referenceDate={dataset.fetchedAt}
              onClose={() => store.select(null)}
              onInspect={() => onView('inspect')}
            />
          </div>
        )}

        {/* Bottom row */}
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col items-start gap-2">
            {legendOpen && (
              <DistrictLegend
                districts={city.districts}
                hidden={store.hiddenDistricts}
                onToggle={store.toggleDistrict}
                onShowAll={store.showAllDistricts}
              />
            )}
            <Panel className="p-1">
              <Button onClick={() => setLegendOpen((o) => !o)} aria-expanded={legendOpen} className="text-xs">
                {legendOpen ? 'Hide districts' : 'Districts'}
              </Button>
            </Panel>
          </div>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 sm:bottom-4">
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
