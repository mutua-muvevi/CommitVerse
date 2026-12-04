import { createRng } from '../core/random';
import type { ArchitecturalFamily, BuildingModel } from '../core/types';
import { commercialBlock, podiumTower, residentialTower, steppedTower } from './families/masonry';
import { curvedTower, glassTower, taperedTower, twistingTower } from './families/towers';
import type { GeometryBuilder, MaterialKey } from './geometry-builder';
import type { ArchitectureSpec, DetailLevel, FamilyGenerator } from './spec';

export const FAMILY_GENERATORS: Record<ArchitecturalFamily, FamilyGenerator> = {
  'glass-tower': glassTower,
  tapered: taperedTower,
  twisting: twistingTower,
  stepped: steppedTower,
  curved: curvedTower,
  commercial: commercialBlock,
  residential: residentialTower,
  'podium-tower': podiumTower,
};

const FACING_ROTATION = Math.PI / 2;

const tintsFor = (building: BuildingModel): Partial<Record<MaterialKey, string>> => ({
  glass: building.palette.glass,
  office: building.palette.facade,
  residential: building.palette.facade,
  concrete: building.palette.facade,
  metal: building.palette.frame,
  accent: building.palette.accent,
  garden: '#6b9b4e',
  roof: '#61656c',
});

export const specFor = (building: BuildingModel, detail: DetailLevel): ArchitectureSpec => ({
  family: building.family,
  width: building.width,
  depth: building.depth,
  height: building.height,
  palette: building.palette,
  landmark: building.landmark,
  complexity: building.complexity,
  activity: building.activity,
  detail,
});

/** Writes one building into the builder, in world space. */
export const buildBuilding = (
  builder: GeometryBuilder,
  building: BuildingModel,
  detail: DetailLevel,
): void => {
  // The same seed for both detail levels keeps the massing identical across LODs.
  const rng = createRng(building.seed);
  const uvRng = rng.fork('facade-offset');
  builder.begin(
    {
      index: building.index,
      x: building.x,
      z: building.z,
      rotation: building.facing * FACING_ROTATION,
      light: building.activity,
      district: building.districtIndex,
      uvOffset: [uvRng.int(0, 7) / 8, uvRng.int(0, 7) / 8],
    },
    tintsFor(building),
  );
  FAMILY_GENERATORS[building.family](builder, specFor(building, detail), rng.fork('architecture'));
};
