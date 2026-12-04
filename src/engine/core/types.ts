/**
 * Engine-level types.
 *
 * The engine never knows about GitHub (or any other provider). Feature modules
 * translate provider data into `CityInput`, and the engine turns that into a
 * fully laid-out `CityModel` which the renderer draws.
 */
import type { Rect } from './math';

export const ARCHITECTURAL_FAMILIES = [
  'glass-tower',
  'tapered',
  'twisting',
  'stepped',
  'curved',
  'commercial',
  'residential',
  'podium-tower',
] as const;

export type ArchitecturalFamily = (typeof ARCHITECTURAL_FAMILIES)[number];

export interface DistrictInput {
  key: string;
  label: string;
  /** CSS colour used for the district ground tint and legend. */
  color: string;
}

export interface CityEntityInput {
  /** Stable identifier: the same id always yields the same building. */
  id: string;
  label: string;
  districtKey: string;
  /** Raw activity magnitude (for example commit count). Must be >= 0. Drives height. */
  magnitude: number;
  /** Raw scale value (for example repository size). Drives the footprint. */
  scale: number;
  /** 0..1: how recently the entity was active. Drives window lighting. */
  activity: number;
  /** 0..1: structural complexity hint. Drives tiers and detailing. */
  complexity: number;
  /** Optional families the data layer prefers; the engine still enforces height rules. */
  preferredFamilies?: readonly ArchitecturalFamily[];
  /** Fixed position for the `slots` layout: a cell of one of the layout's blocks. */
  slot?: { block: string; column: number; row: number };
}

/**
 * A block of fixed lots for the `slots` layout, for example one calendar month
 * (columns = weeks, rows = days of the week). Blocks with the same `band` sit
 * side by side along a street; bands are stacked along avenues.
 */
export interface SlotBlockInput {
  key: string;
  label: string;
  band: number;
  columns: number;
  rows: number;
  /** District (for colour, legend and filtering) this block belongs to. */
  districtKey: string;
}

export type LayoutInput =
  /** Packs districts into a street grid; the tallest buildings gather at district centres. */
  | { kind: 'districts' }
  /** Every entity sits at a fixed slot inside a fixed block (chronological layouts). */
  | { kind: 'slots'; blocks: readonly SlotBlockInput[] };

export interface HeightScaleConfig {
  /** Height of the smallest non-zero building, in metres. */
  minHeight: number;
  /** Height of the most active entity, in metres. */
  maxHeight: number;
  /** When true, a magnitude of exactly 0 produces flat ground (no building). */
  zeroIsFlat: boolean;
}

export interface CityInput {
  /** Seed for every random decision. Same seed + same data = same city. */
  seed: string;
  districts: readonly DistrictInput[];
  entities: readonly CityEntityInput[];
  heightScale?: Partial<HeightScaleConfig>;
  /** Defaults to `districts`. */
  layout?: LayoutInput;
}

export interface BuildingPalette {
  /** Tint for glass curtain walls. */
  glass: string;
  /** Tint for masonry / concrete facades. */
  facade: string;
  /** Structural frame, fins, podium. */
  frame: string;
  /** Crown lights and accents. */
  accent: string;
}

export type Facing = 0 | 1 | 2 | 3; // multiples of 90° around +Y; 0 faces +Z

export interface BuildingModel {
  /** Dense index (0..n-1) written into GPU attributes for picking and highlighting. */
  index: number;
  id: string;
  label: string;
  districtKey: string;
  districtIndex: number;
  x: number;
  z: number;
  /** Footprint width along local X, before rotation. */
  width: number;
  /** Footprint depth along local Z, before rotation. */
  depth: number;
  height: number;
  /** Direction the entrance faces (towards the nearest road). */
  facing: Facing;
  family: ArchitecturalFamily;
  palette: BuildingPalette;
  /** Numeric seed for architectural detail decisions. */
  seed: number;
  activity: number;
  complexity: number;
  /** Among the tallest buildings of the city: receives a signature crown. */
  landmark: boolean;
  /** The lot reserved for this building (footprint is always inside it). */
  lot: Rect;
  /** Spatial chunk used to batch geometry for culling. */
  chunkKey: string;
}

export type BlockKind = 'buildings' | 'park' | 'plaza';

export interface CityBlock {
  id: string;
  /** Grid column / row of the block. */
  col: number;
  row: number;
  rect: Rect;
  kind: BlockKind;
  districtKey: string | null;
}

export interface RoadSegment {
  id: string;
  /** Centre point. */
  x: number;
  z: number;
  length: number;
  width: number;
  axis: 'x' | 'z';
}

export interface Intersection {
  id: string;
  x: number;
  z: number;
  size: number;
}

export interface Pond {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}

export interface ParkModel {
  id: string;
  /** 'park': informal lawn with trees and a pond; 'square': formal garden square. */
  style: 'park' | 'square';
  rect: Rect;
  /** Lawn areas. */
  lawns: Rect[];
  pond: Pond | null;
  /** Footpaths as thin rectangles. */
  paths: Rect[];
  /** Small plaza with a fountain at the park centre. */
  fountain: { x: number; z: number; radius: number } | null;
}

export interface TreeInstance {
  x: number;
  z: number;
  scale: number;
  kind: 'deciduous' | 'conifer';
  /** 0..1 colour variation. */
  tint: number;
}

export interface StreetLightInstance {
  x: number;
  z: number;
  /** Rotation around Y so the lamp arm leans over the road. */
  rotation: number;
}

export interface DistrictModel {
  key: string;
  label: string;
  color: string;
  index: number;
  rect: Rect;
  buildingCount: number;
}

/** A text label floating over the city (district names, month names, …). */
export interface CityLabel {
  key: string;
  text: string;
  x: number;
  y: number;
  z: number;
  color: string;
  districtKey: string;
}

export interface CityModel {
  seed: string;
  layout: LayoutInput['kind'];
  /** Extent of blocks and roads. */
  bounds: Rect;
  blocks: CityBlock[];
  roads: RoadSegment[];
  intersections: Intersection[];
  parks: ParkModel[];
  trees: TreeInstance[];
  streetLights: StreetLightInstance[];
  districts: DistrictModel[];
  buildings: BuildingModel[];
  /** Entity ids that intentionally produced no building (for example zero activity). */
  flatEntityIds: string[];
  /** Flat lawn lots (zero-activity days, unused lots). */
  lawns: Rect[];
  labels: CityLabel[];
  maxBuildingHeight: number;
}

export type QualityPreset = 'low' | 'medium' | 'high';
export type TimeOfDay = 'day' | 'dusk' | 'night';
