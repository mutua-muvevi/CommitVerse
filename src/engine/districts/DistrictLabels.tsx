'use client';

import type { BuildingModel, DistrictModel } from '../core/types';
import { LabelSprite } from './LabelSprite';

/** Floating district names near the front edge of each district. */
export const DistrictLabels = ({
  districts,
  hidden,
}: {
  districts: readonly DistrictModel[];
  hidden: ReadonlySet<string>;
}) => (
  <>
    {districts.map((d) => (
      <LabelSprite
        key={d.key}
        text={d.label}
        dotColor={d.color}
        position={[(d.rect.minX + d.rect.maxX) / 2, 8, d.rect.maxZ - 6]}
        opacity={hidden.has(d.key) ? 0.4 : 1}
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
