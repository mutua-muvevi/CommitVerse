'use client';

import type { BuildingModel, CityLabel } from '../core/types';
import { LabelSprite } from './LabelSprite';

/** Floating labels: district names, or month names in a calendar city. */
export const CityLabels = ({
  labels,
  hidden,
}: {
  labels: readonly CityLabel[];
  hidden: ReadonlySet<string>;
}) => (
  <>
    {labels.map((label) => (
      <LabelSprite
        key={label.key}
        text={label.text}
        dotColor={label.color}
        position={[label.x, label.y, label.z]}
        opacity={hidden.has(label.districtKey) ? 0.4 : 1}
      />
    ))}
  </>
);

/** Name tag above the hovered building. */
export const HoverLabel = ({ building }: { building: BuildingModel | null }) =>
  building ? (
    <LabelSprite
      key={building.id}
      text={building.label}
      variant="light"
      position={[building.x, building.height + 10, building.z]}
    />
  ) : null;
