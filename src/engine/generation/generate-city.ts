import { clamp, rectCenter, type Rect } from '../core/math';
import { createRng, hashString } from '../core/random';
import type {
  BuildingModel,
  CityEntityInput,
  CityInput,
  CityModel,
  DistrictModel,
  Facing,
  TreeInstance,
} from '../core/types';
import { choosePalette, chooseFamily } from './architecture-selection';
import {
  generatePark,
  generateRoads,
  generateSquare,
  generateStreetFurniture,
  perimeterTrees,
  plazaTrees,
  pocketParkTrees,
  scatterParkTrees,
} from './environment';
import { chunkKeyFor } from './grid';
import { layoutDistricts, type LayoutEntity } from './layout';
import { resolveHeightScale, scaleFootprint, scaleHeight } from './scaling';

/** Share of buildings that become landmark towers with a whole block each. */
const LANDMARK_SHARE = 0.08;
/** A landmark must also reach this fraction of the city's maximum height. */
const LANDMARK_MIN_RELATIVE_HEIGHT = 0.55;

const validateInput = (input: CityInput): void => {
  const districtKeys = new Set<string>();
  for (const d of input.districts) {
    if (districtKeys.has(d.key)) throw new Error(`Duplicate district key "${d.key}"`);
    districtKeys.add(d.key);
  }
  const ids = new Set<string>();
  for (const e of input.entities) {
    if (ids.has(e.id)) throw new Error(`Duplicate entity id "${e.id}"`);
    ids.add(e.id);
    if (!districtKeys.has(e.districtKey)) {
      throw new Error(`Entity "${e.id}" references unknown district "${e.districtKey}"`);
    }
    if (!Number.isFinite(e.magnitude) || e.magnitude < 0) {
      throw new Error(`Entity "${e.id}" has an invalid magnitude (${e.magnitude})`);
    }
  }
};

/** Footprint dimensions for a building, always fitting inside its lot with a setback. */
const footprintFor = (
  entity: CityEntityInput,
  lot: Rect,
  landmark: boolean,
  scaleMax: number,
  squareish: boolean,
  aspect: number,
): { width: number; depth: number } => {
  const lotSize = Math.min(lot.maxX - lot.minX, lot.maxZ - lot.minZ);
  // Landmarks keep a plaza around them; regular lots keep room for an entrance canopy.
  const maxEdge = landmark ? lotSize * 0.72 : lotSize - 4.5;
  const minEdge = landmark ? lotSize * 0.5 : Math.min(12, maxEdge);
  const edge = scaleFootprint(entity.scale, scaleMax, minEdge, maxEdge);
  return { width: edge, depth: squareish ? edge : edge * aspect };
};

export const generateCity = (input: CityInput): CityModel => {
  validateInput(input);
  const heightScale = resolveHeightScale(input.heightScale);
  const rootRng = createRng(input.seed);

  const magnitudeMax = input.entities.reduce((m, e) => Math.max(m, e.magnitude), 0);
  const scaleMax = input.entities.reduce((m, e) => Math.max(m, e.scale), 0);

  const heights = new Map<string, number>();
  const flatEntityIds: string[] = [];
  for (const entity of input.entities) {
    const h = scaleHeight(entity.magnitude, magnitudeMax, heightScale);
    if (h <= 0) flatEntityIds.push(entity.id);
    else heights.set(entity.id, h);
  }

  const built = input.entities.filter((e) => heights.has(e.id));
  const maxHeight = built.reduce((m, e) => Math.max(m, heights.get(e.id) ?? 0), 0);
  const landmarkCount = built.length >= 6 ? Math.max(1, Math.round(built.length * LANDMARK_SHARE)) : 0;
  const landmarkIds = new Set(
    [...built]
      .sort((a, b) => (heights.get(b.id) ?? 0) - (heights.get(a.id) ?? 0) || a.id.localeCompare(b.id))
      .slice(0, landmarkCount)
      .filter((e) => (heights.get(e.id) ?? 0) >= maxHeight * LANDMARK_MIN_RELATIVE_HEIGHT)
      .map((e) => e.id),
  );

  const layoutEntities: LayoutEntity[] = built.map((e) => ({
    id: e.id,
    districtKey: e.districtKey,
    height: heights.get(e.id) ?? 0,
    landmark: landmarkIds.has(e.id),
  }));
  const layout = layoutDistricts(input.districts, layoutEntities);

  const districtIndex = new Map(input.districts.map((d, i) => [d.key, i]));
  const districtColor = new Map(input.districts.map((d) => [d.key, d.color]));
  const entityById = new Map(input.entities.map((e) => [e.id, e]));

  const buildings: BuildingModel[] = layout.assignments
    // Stable order so building indices never depend on layout iteration details.
    .slice()
    .sort((a, b) => a.entityId.localeCompare(b.entityId))
    .map((assignment, index) => {
      const entity = entityById.get(assignment.entityId)!;
      const seed = hashString(`${input.seed}|${entity.id}`);
      const rng = createRng(seed);
      const height = heights.get(entity.id)!;
      const family = chooseFamily(rng.fork('family'), height, assignment.landmark, entity.preferredFamilies);
      const squareish = family === 'twisting' || family === 'curved' || family === 'tapered';
      const { width, depth } = footprintFor(
        entity,
        assignment.lot,
        assignment.landmark,
        scaleMax,
        squareish,
        rng.range(0.72, 1),
      );
      const centre = rectCenter(assignment.lot);
      const facing: Facing = assignment.facing;
      return {
        index,
        id: entity.id,
        label: entity.label,
        districtKey: entity.districtKey,
        districtIndex: districtIndex.get(entity.districtKey) ?? 0,
        x: centre.x,
        z: centre.z,
        width,
        depth,
        height,
        facing,
        family,
        palette: choosePalette(rng.fork('palette'), districtColor.get(entity.districtKey) ?? '#ffffff'),
        seed,
        activity: clamp(entity.activity, 0, 1),
        complexity: clamp(entity.complexity, 0, 1),
        landmark: assignment.landmark,
        lot: assignment.lot,
        chunkKey: chunkKeyFor(assignment.col, assignment.row),
      };
    });

  const { roads, intersections } = generateRoads(layout.cols, layout.rows, layout.origin);

  const envRng = rootRng.fork('environment');
  const trees: TreeInstance[] = [];
  const parks = layout.blocks.filter((b) => b.kind === 'park').map((b) => generatePark(b, envRng.fork(b.id)));
  for (const park of parks) trees.push(...scatterParkTrees(park, envRng.fork(`trees-${park.id}`)));
  for (const block of layout.blocks.filter((b) => b.kind === 'plaza')) {
    parks.push(generateSquare(block));
    trees.push(...plazaTrees(block));
  }
  layout.emptyLots.forEach((lot, i) => trees.push(...pocketParkTrees(lot, envRng.fork(`pocket-${i}`))));
  const furniture = generateStreetFurniture(layout.blocks, envRng.fork('street'));
  trees.push(...furniture.trees);

  const districts: DistrictModel[] = layout.districts.map((placement) => {
    const source = input.districts.find((d) => d.key === placement.key)!;
    return {
      key: source.key,
      label: source.label,
      color: source.color,
      index: districtIndex.get(source.key) ?? 0,
      rect: placement.rect,
      buildingCount: placement.buildingCount,
    };
  });

  const first = layout.blocks[0]?.rect;
  const last = layout.blocks[layout.blocks.length - 1]?.rect;
  const half = 8; // half road width around the outermost blocks
  const bounds: Rect =
    first && last
      ? { minX: first.minX - half, minZ: first.minZ - half, maxX: last.maxX + half, maxZ: last.maxZ + half }
      : { minX: -40, minZ: -40, maxX: 40, maxZ: 40 };

  if (layout.blocks.length > 0) trees.push(...perimeterTrees(bounds, envRng.fork('perimeter')));

  return {
    seed: input.seed,
    bounds,
    blocks: layout.blocks,
    roads,
    intersections,
    parks,
    trees,
    streetLights: furniture.lights,
    districts,
    buildings,
    flatEntityIds,
    maxBuildingHeight: maxHeight,
  };
};
