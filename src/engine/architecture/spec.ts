import type { Rng } from '../core/random';
import type { ArchitecturalFamily, BuildingPalette } from '../core/types';
import type { GeometryBuilder } from './geometry-builder';

export type DetailLevel = 'high' | 'low';

/** Everything an architectural generator needs; independent of any data source. */
export interface ArchitectureSpec {
  family: ArchitecturalFamily;
  width: number;
  depth: number;
  height: number;
  palette: BuildingPalette;
  landmark: boolean;
  complexity: number;
  activity: number;
  detail: DetailLevel;
}

export type FamilyGenerator = (builder: GeometryBuilder, spec: ArchitectureSpec, rng: Rng) => void;

/** Standard floor-to-floor height used to size podiums, crowns and slabs. */
export const FLOOR_HEIGHT = 3.6;

/** Buildings with recent activity get illuminated crowns. */
export const CROWN_LIGHT_THRESHOLD = 0.35;
