'use client';

import { useMemo } from 'react';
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
}: {
  dataset: DeveloperDataset;
  modeLinks: Record<CityMode, string>;
  avatarUrl?: string | null;
}) => {
  const grouping = useVisualizationStore((s) => s.grouping);
  const setGrouping = useVisualizationStore((s) => s.setGrouping);
  const hiddenDistricts = useVisualizationStore((s) => s.hiddenDistricts);
  const toggleDistrict = useVisualizationStore((s) => s.toggleDistrict);
  const showAllDistricts = useVisualizationStore((s) => s.showAllDistricts);
  const selectedId = useVisualizationStore((s) => s.selectedId);
  const select = useVisualizationStore((s) => s.select);
  const requestCamera = useVisualizationStore((s) => s.requestCamera);

  const mapping = useMemo(() => repositoriesToCityInput(dataset, grouping), [dataset, grouping]);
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
      summary={`${city.buildings.length} repositories`}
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
        <DistrictLegend
          districts={city.districts}
          hidden={hiddenDistricts}
          onToggle={toggleDistrict}
          onShowAll={showAllDistricts}
        />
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
