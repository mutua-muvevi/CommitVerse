'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { generateCity } from '@/engine/generation/generate-city';
import { GROUPINGS, type Grouping } from '@/features/repository-skyline/districts';
import { repositoriesToCityInput } from '@/features/repository-skyline/to-city-input';
import { useVisualizationStore } from '@/stores/visualization-store';
import type { DeveloperDataset } from '@/types/repository';
import { DistrictLegend } from '../panels/DistrictLegend';
import { RepositoryPanel } from '../panels/RepositoryPanel';
import { SegmentedControl } from '../ui/primitives';
import { CityShell, type CityMode } from './CityShell';

const GROUPING_LABELS: Record<Grouping, string> = { technology: 'By technology', activity: 'By activity' };

/** Repository Skyline: one repository = one skyscraper. */
export const RepositorySkylineExperience = ({
  dataset,
  modeLinks,
  avatarUrl = null,
  account,
}: {
  dataset: DeveloperDataset;
  modeLinks: Record<CityMode, string>;
  avatarUrl?: string | null;
  account?: ReactNode;
}) => {
  const [hidePrivate, setHidePrivate] = useState(false);
  const privateCount = dataset.repositories.filter((r) => r.visibility === 'private').length;
  const visible = useMemo(
    () =>
      hidePrivate
        ? { ...dataset, repositories: dataset.repositories.filter((r) => r.visibility === 'public') }
        : dataset,
    [dataset, hidePrivate],
  );
  const grouping = useVisualizationStore((s) => s.grouping);
  const setGrouping = useVisualizationStore((s) => s.setGrouping);
  const hiddenDistricts = useVisualizationStore((s) => s.hiddenDistricts);
  const toggleDistrict = useVisualizationStore((s) => s.toggleDistrict);
  const showAllDistricts = useVisualizationStore((s) => s.showAllDistricts);
  const selectedId = useVisualizationStore((s) => s.selectedId);
  const select = useVisualizationStore((s) => s.select);
  const requestCamera = useVisualizationStore((s) => s.requestCamera);

  const mapping = useMemo(() => repositoriesToCityInput(visible, grouping), [visible, grouping]);
  const city = useMemo(() => generateCity(mapping.input), [mapping]);

  const building = selectedId ? city.buildings.find((b) => b.id === selectedId) : undefined;
  const repository = selectedId ? mapping.repositoryById.get(selectedId) : undefined;
  const metrics = selectedId ? mapping.metricsById.get(selectedId) : undefined;

  return (
    <CityShell
      city={city}
      mode="repositories"
      modeLinks={modeLinks}
      developer={{
        login: dataset.login,
        displayName: dataset.displayName,
        source: dataset.source,
        avatarUrl,
      }}
      account={account}
      summary={
        privateCount > 0
          ? `${city.buildings.length} repositories · ${dataset.repositories.length - privateCount} public, ${privateCount} private`
          : `${city.buildings.length} public repositories`
      }
      controls={
        <SegmentedControl
          label="District grouping"
          options={GROUPINGS.map((g) => ({ value: g, label: GROUPING_LABELS[g] }))}
          value={grouping}
          onChange={setGrouping}
          size="sm"
        />
      }
      legend={
        <div className="flex flex-col gap-2">
          {privateCount > 0 && (
            <label className="pointer-events-auto flex w-[min(16rem,calc(100vw-1rem))] cursor-pointer items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white/80 px-3 py-2 text-xs backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70">
              <span>
                <span className="font-semibold">{privateCount} private</span>
                <span className="text-zinc-500"> · only visible to you</span>
              </span>
              <span className="flex items-center gap-1.5">
                Hide
                <input
                  type="checkbox"
                  checked={hidePrivate}
                  onChange={(e) => setHidePrivate(e.target.checked)}
                  className="accent-amber-400"
                />
              </span>
            </label>
          )}
          <DistrictLegend
            districts={city.districts}
            hidden={hiddenDistricts}
            onToggle={toggleDistrict}
            onShowAll={showAllDistricts}
          />
        </div>
      }
      detail={
        building && repository && metrics ? (
          <RepositoryPanel
            repository={repository}
            building={building}
            metrics={metrics}
            source={dataset.source}
            referenceDate={dataset.fetchedAt}
            onClose={() => select(null)}
            onInspect={() => requestCamera('inspect', building.index)}
          />
        ) : null
      }
    />
  );
};
