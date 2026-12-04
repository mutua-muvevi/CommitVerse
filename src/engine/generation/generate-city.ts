import { clamp, rectCenter, type Rect } from '../core/math';
import { createRng, hashString } from '../core/random';
import type {
  BuildingModel,
  CityBlock,
  CityEntityInput,
  CityInput,
  CityLabel,
  CityModel,
  DistrictModel,
  Facing,
  Intersection,
  RoadSegment,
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
import { layoutSlots } from './layout-slots';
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
    if (input.layout?.kind === 'slots' && !e.slot) {
      throw new Error(`Entity "${e.id}" needs a slot for the slots layout`);
    }
  }
  if (input.layout?.kind === 'slots') {
    const blockKeys = new Set<string>();
    for (const b of input.layout.blocks) {
      if (blockKeys.has(b.key)) throw new Error(`Duplicate block key "${b.key}"`);
      blockKeys.add(b.key);
      if (!districtKeys.has(b.districtKey)) {
        throw new Error(`Block "${b.key}" references unknown district "${b.districtKey}"`);
      }
    }
  }
};

/** What a layout strategy hands back to the generator. */
interface Placement {
  assignments: Array<{ entityId: string; lot: Rect; facing: Facing; chunkKey: string; landmark: boolean }>;
  blocks: CityBlock[];
  /** Blocks to turn into informal parks. */
  parkBlocks: CityBlock[];
  /** Blocks to turn into formal garden squares. */
  squareBlocks: CityBlock[];
  roads: RoadSegment[];
  intersections: Intersection[];
  /** Unused lots that get a few trees. */
  pocketLots: Rect[];
  lawns: Rect[];
  labels: CityLabel[];
  districtRects: Map<string, Rect>;
  bounds: Rect;
}

const union = (a: Rect | undefined, b: Rect): Rect =>
  a
    ? {
        minX: Math.min(a.minX, b.minX),
        minZ: Math.min(a.minZ, b.minZ),
        maxX: Math.max(a.maxX, b.maxX),
        maxZ: Math.max(a.maxZ, b.maxZ),
      }
    : b;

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

  const districtIndex = new Map(input.districts.map((d, i) => [d.key, i]));
  const districtColor = new Map(input.districts.map((d) => [d.key, d.color]));
  const districtLabel = new Map(input.districts.map((d) => [d.key, d.label]));

  let placement: Placement;
  if (input.layout?.kind === 'slots') {
    const slots = layoutSlots(
      input.layout.blocks,
      input.entities.map((e) => ({ id: e.id, slot: e.slot! })),
    );
    const assignments: Placement['assignments'] = [];
    const lawns: Rect[] = [];
    for (const entity of input.entities) {
      const lot = slots.lots.get(entity.id)!;
      if (heights.has(entity.id)) assignments.push({ ...lot, landmark: landmarkIds.has(entity.id) });
      else lawns.push(lot.lot); // no activity: flat ground
    }
    const districtRects = new Map<string, Rect>();
    const labels: CityLabel[] = input.layout.blocks.map((block) => {
      const rect = slots.blockRects.get(block.key)!;
      districtRects.set(block.districtKey, union(districtRects.get(block.districtKey), rect));
      return {
        key: block.key,
        text: block.label,
        x: (rect.minX + rect.maxX) / 2,
        y: 4,
        z: rect.maxZ - 1.5,
        color: districtColor.get(block.districtKey) ?? '#ffffff',
        districtKey: block.districtKey,
      };
    });
    placement = {
      assignments,
      blocks: slots.blocks,
      parkBlocks: slots.parkBlocks,
      squareBlocks: [],
      roads: slots.roads,
      intersections: slots.intersections,
      pocketLots: [],
      lawns,
      labels,
      districtRects,
      bounds: slots.bounds,
    };
  } else {
    const layoutEntities: LayoutEntity[] = built.map((e) => ({
      id: e.id,
      districtKey: e.districtKey,
      height: heights.get(e.id) ?? 0,
      landmark: landmarkIds.has(e.id),
    }));
    const layout = layoutDistricts(input.districts, layoutEntities);
    const { roads, intersections } = generateRoads(layout.cols, layout.rows, layout.origin);
    const first = layout.blocks[0]?.rect;
    const last = layout.blocks[layout.blocks.length - 1]?.rect;
    const half = 8; // half road width around the outermost blocks
    placement = {
      assignments: layout.assignments.map((a) => ({
        entityId: a.entityId,
        lot: a.lot,
        facing: a.facing,
        chunkKey: chunkKeyFor(a.col, a.row),
        landmark: a.landmark,
      })),
      blocks: layout.blocks,
      parkBlocks: layout.blocks.filter((b) => b.kind === 'park'),
      squareBlocks: layout.blocks.filter((b) => b.kind === 'plaza'),
      roads,
      intersections,
      pocketLots: layout.emptyLots,
      lawns: layout.emptyLots,
      labels: layout.districts.map((d) => ({
        key: d.key,
        text: districtLabel.get(d.key) ?? d.key,
        x: (d.rect.minX + d.rect.maxX) / 2,
        y: 8,
        z: d.rect.maxZ - 6,
        color: districtColor.get(d.key) ?? '#ffffff',
        districtKey: d.key,
      })),
      districtRects: new Map(layout.districts.map((d) => [d.key, d.rect])),
      bounds:
        first && last
          ? {
              minX: first.minX - half,
              minZ: first.minZ - half,
              maxX: last.maxX + half,
              maxZ: last.maxZ + half,
            }
          : { minX: -40, minZ: -40, maxX: 40, maxZ: 40 },
    };
  }

  const entityById = new Map(input.entities.map((e) => [e.id, e]));

  const buildings: BuildingModel[] = placement.assignments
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
        chunkKey: assignment.chunkKey,
      };
    });

  const envRng = rootRng.fork('environment');
  const trees: TreeInstance[] = [];
  const parks = placement.parkBlocks.map((b) => generatePark(b, envRng.fork(b.id)));
  for (const park of parks) trees.push(...scatterParkTrees(park, envRng.fork(`trees-${park.id}`)));
  for (const block of placement.squareBlocks) {
    parks.push(generateSquare(block));
    trees.push(...plazaTrees(block));
  }
  placement.pocketLots.forEach((lot, i) => trees.push(...pocketParkTrees(lot, envRng.fork(`pocket-${i}`))));
  const allBlocks = [
    ...placement.blocks,
    ...placement.parkBlocks.filter((b) => !placement.blocks.includes(b)),
  ];
  const furniture = generateStreetFurniture(allBlocks, envRng.fork('street'));
  trees.push(...furniture.trees);

  const buildingCount = new Map<string, number>();
  for (const b of buildings) buildingCount.set(b.districtKey, (buildingCount.get(b.districtKey) ?? 0) + 1);
  const districts: DistrictModel[] = input.districts
    .filter((d) => placement.districtRects.has(d.key))
    .map((d) => ({
      key: d.key,
      label: d.label,
      color: d.color,
      index: districtIndex.get(d.key) ?? 0,
      rect: placement.districtRects.get(d.key)!,
      buildingCount: buildingCount.get(d.key) ?? 0,
    }));

  const { bounds } = placement;
  if (allBlocks.length > 0) trees.push(...perimeterTrees(bounds, envRng.fork('perimeter')));

  return {
    seed: input.seed,
    layout: input.layout?.kind ?? 'districts',
    bounds,
    blocks: allBlocks,
    roads: placement.roads,
    intersections: placement.intersections,
    parks,
    trees,
    streetLights: furniture.lights,
    districts,
    buildings,
    flatEntityIds,
    lawns: placement.lawns,
    labels: placement.labels,
    maxBuildingHeight: maxHeight,
  };
};
