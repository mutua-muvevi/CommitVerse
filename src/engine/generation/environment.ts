import type { Rect } from '../core/math';
import type { Rng } from '../core/random';
import type {
  CityBlock,
  Intersection,
  ParkModel,
  RoadSegment,
  StreetLightInstance,
  TreeInstance,
} from '../core/types';
import { GRID, PITCH, buildableRect, type GridOrigin } from './grid';

/**
 * Streets, parks, trees and street lights around the laid-out blocks.
 */

export const generateRoads = (
  cols: number,
  rows: number,
  origin: GridOrigin,
): { roads: RoadSegment[]; intersections: Intersection[] } => {
  const roads: RoadSegment[] = [];
  const intersections: Intersection[] = [];

  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) {
      const x = origin.x + c * PITCH;
      const z = origin.z + r * PITCH;
      intersections.push({ id: `x-${c}-${r}`, x, z, size: GRID.roadWidth });
      // Road running along +X to the next intersection.
      if (c < cols) {
        roads.push({
          id: `rx-${c}-${r}`,
          x: x + PITCH / 2,
          z,
          length: GRID.blockSize,
          width: GRID.roadWidth,
          axis: 'x',
        });
      }
      // Road running along +Z to the next intersection.
      if (r < rows) {
        roads.push({
          id: `rz-${c}-${r}`,
          x,
          z: z + PITCH / 2,
          length: GRID.blockSize,
          width: GRID.roadWidth,
          axis: 'z',
        });
      }
    }
  }

  return { roads, intersections };
};

const insidePond = (x: number, z: number, park: ParkModel, margin: number): boolean => {
  if (!park.pond) return false;
  const { pond } = park;
  const nx = (x - pond.x) / (pond.radiusX + margin);
  const nz = (z - pond.z) / (pond.radiusZ + margin);
  return nx * nx + nz * nz < 1;
};

const onPath = (x: number, z: number, paths: Rect[], margin: number): boolean =>
  paths.some((p) => x > p.minX - margin && x < p.maxX + margin && z > p.minZ - margin && z < p.maxZ + margin);

export const generatePark = (block: CityBlock, rng: Rng): ParkModel => {
  const area = buildableRect(block.rect);
  const cx = (area.minX + area.maxX) / 2;
  const cz = (area.minZ + area.maxZ) / 2;
  const pathWidth = 3;
  const paths: Rect[] = [
    { minX: area.minX, maxX: area.maxX, minZ: cz - pathWidth / 2, maxZ: cz + pathWidth / 2 },
    { minX: cx - pathWidth / 2, maxX: cx + pathWidth / 2, minZ: area.minZ, maxZ: area.maxZ },
  ];

  const hasPond = rng.chance(0.55);
  let pond: ParkModel['pond'] = null;
  if (hasPond) {
    // Pond sits in one quadrant, clear of the crossing paths.
    const qx = rng.chance(0.5) ? 1 : -1;
    const qz = rng.chance(0.5) ? 1 : -1;
    const quadrant = (area.maxX - area.minX) / 2;
    pond = {
      x: cx + qx * quadrant * 0.5,
      z: cz + qz * quadrant * 0.5,
      radiusX: Math.min(16, quadrant * rng.range(0.28, 0.36)),
      radiusZ: Math.min(14, quadrant * rng.range(0.24, 0.34)),
    };
  }

  return {
    id: `park-${block.id}`,
    style: 'park',
    rect: area,
    lawns: [area],
    pond,
    paths,
    fountain: hasPond ? null : { x: cx, z: cz, radius: 4.5 },
  };
};

/** Scatters trees on a jittered grid, avoiding paths, ponds and the fountain. */
export const scatterParkTrees = (park: ParkModel, rng: Rng, density = 1): TreeInstance[] => {
  const trees: TreeInstance[] = [];
  const spacing = 7.5 / Math.sqrt(Math.max(0.1, density));
  const { rect } = park;
  for (let z = rect.minZ + 3; z < rect.maxZ - 2; z += spacing) {
    for (let x = rect.minX + 3; x < rect.maxX - 2; x += spacing) {
      if (!rng.chance(0.78)) continue;
      const tx = x + rng.range(-2.2, 2.2);
      const tz = z + rng.range(-2.2, 2.2);
      if (onPath(tx, tz, park.paths, 2.2)) continue;
      if (insidePond(tx, tz, park, 2.5)) continue;
      if (park.fountain) {
        const d = Math.hypot(tx - park.fountain.x, tz - park.fountain.z);
        if (d < park.fountain.radius + 3) continue;
      }
      trees.push({
        x: tx,
        z: tz,
        scale: rng.range(0.8, 1.35),
        kind: rng.chance(0.3) ? 'conifer' : 'deciduous',
        tint: rng.next(),
      });
    }
  }
  return trees;
};

/** A few trees on a lot nobody built on, so it reads as a pocket park. */
export const pocketParkTrees = (lot: Rect, rng: Rng): TreeInstance[] => {
  const trees: TreeInstance[] = [];
  const cx = (lot.minX + lot.maxX) / 2;
  const cz = (lot.minZ + lot.maxZ) / 2;
  const r = (lot.maxX - lot.minX) * 0.3;
  const count = rng.int(4, 6);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + rng.range(-0.2, 0.2);
    trees.push({
      x: cx + Math.cos(a) * r,
      z: cz + Math.sin(a) * r,
      scale: rng.range(0.75, 1.1),
      kind: 'deciduous',
      tint: rng.next(),
    });
  }
  return trees;
};

/** Positions along an edge: lamps every ~22 m starting 10 m in, trees halfway between lamps. */
export const edgeStops = (length: number): { lamps: number[]; trees: number[] } => {
  const lamps: number[] = [];
  for (let t = 10; t <= length - 8; t += 22) lamps.push(t);
  const trees = lamps.slice(1).map((t, i) => (t + lamps[i]!) / 2);
  return { lamps, trees };
};

/**
 * Street trees and lamps along every block edge, on the sidewalk, clear of
 * the corners. Lamps and trees alternate.
 */
export const generateStreetFurniture = (
  blocks: readonly CityBlock[],
  rng: Rng,
  treeDensity = 1,
): { trees: TreeInstance[]; lights: StreetLightInstance[] } => {
  const trees: TreeInstance[] = [];
  const lights: StreetLightInstance[] = [];
  const inset = 1.2;

  for (const block of blocks) {
    const { rect } = block;
    const width = rect.maxX - rect.minX;
    const depth = rect.maxZ - rect.minZ;
    // [start, direction, length, rotation facing the road]
    const edges = [
      { sx: rect.minX, sz: rect.minZ + inset, dx: 1, dz: 0, len: width, rot: Math.PI }, // road at -Z
      { sx: rect.minX, sz: rect.maxZ - inset, dx: 1, dz: 0, len: width, rot: 0 }, // road at +Z
      { sx: rect.minX + inset, sz: rect.minZ, dx: 0, dz: 1, len: depth, rot: -Math.PI / 2 }, // road at -X
      { sx: rect.maxX - inset, sz: rect.minZ, dx: 0, dz: 1, len: depth, rot: Math.PI / 2 }, // road at +X
    ];
    for (const edge of edges) {
      const stops = edgeStops(edge.len);
      for (const t of stops.lamps) {
        lights.push({ x: edge.sx + edge.dx * t, z: edge.sz + edge.dz * t, rotation: edge.rot });
      }
      if (block.kind === 'park') continue; // parks already have their own trees
      for (const t of stops.trees) {
        if (!rng.chance(0.85 * treeDensity)) continue;
        trees.push({
          x: edge.sx + edge.dx * t,
          z: edge.sz + edge.dz * t,
          scale: rng.range(0.7, 0.95),
          kind: 'deciduous',
          tint: rng.next(),
        });
      }
    }
  }

  return { trees, lights };
};

/** A formal garden square: four lawns around a paved cross with a central fountain. */
export const generateSquare = (block: CityBlock): ParkModel => {
  const area = buildableRect(block.rect);
  const cx = (area.minX + area.maxX) / 2;
  const cz = (area.minZ + area.maxZ) / 2;
  const walk = 4; // half-width of the paved cross
  const edge = 1.5;
  return {
    id: `square-${block.id}`,
    style: 'square',
    rect: area,
    lawns: [
      { minX: area.minX + edge, maxX: cx - walk, minZ: area.minZ + edge, maxZ: cz - walk },
      { minX: cx + walk, maxX: area.maxX - edge, minZ: area.minZ + edge, maxZ: cz - walk },
      { minX: area.minX + edge, maxX: cx - walk, minZ: cz + walk, maxZ: area.maxZ - edge },
      { minX: cx + walk, maxX: area.maxX - edge, minZ: cz + walk, maxZ: area.maxZ - edge },
    ],
    pond: null,
    paths: [],
    fountain: { x: cx, z: cz, radius: 3.5 },
  };
};

/** Waterfront promenade trees in the green margin around the street grid. */
export const perimeterTrees = (bounds: Rect, rng: Rng): TreeInstance[] => {
  const trees: TreeInstance[] = [];
  for (const offset of [16, 34, 52]) {
    const r = {
      minX: bounds.minX - offset,
      maxX: bounds.maxX + offset,
      minZ: bounds.minZ - offset,
      maxZ: bounds.maxZ + offset,
    };
    const sides = [
      { x0: r.minX, z0: r.minZ, dx: 1, dz: 0, len: r.maxX - r.minX },
      { x0: r.minX, z0: r.maxZ, dx: 1, dz: 0, len: r.maxX - r.minX },
      { x0: r.minX, z0: r.minZ, dx: 0, dz: 1, len: r.maxZ - r.minZ },
      { x0: r.maxX, z0: r.minZ, dx: 0, dz: 1, len: r.maxZ - r.minZ },
    ];
    for (const side of sides) {
      for (let t = 0; t < side.len; t += rng.range(9, 15)) {
        if (!rng.chance(offset === 16 ? 0.9 : 0.6)) continue;
        trees.push({
          x: side.x0 + side.dx * t + rng.range(-2, 2),
          z: side.z0 + side.dz * t + rng.range(-2, 2),
          scale: rng.range(0.85, 1.4),
          kind: rng.chance(offset === 16 ? 0.15 : 0.45) ? 'conifer' : 'deciduous',
          tint: rng.next(),
        });
      }
    }
  }
  return trees;
};

/** Trees in a plaza block: a formal grid with an open centre. */
export const plazaTrees = (block: CityBlock): TreeInstance[] => {
  const area = buildableRect(block.rect);
  const trees: TreeInstance[] = [];
  const steps = 4;
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < steps; j += 1) {
      if ((i === 1 || i === 2) && (j === 1 || j === 2)) continue;
      const x = area.minX + ((i + 0.5) / steps) * (area.maxX - area.minX);
      const z = area.minZ + ((j + 0.5) / steps) * (area.maxZ - area.minZ);
      trees.push({ x, z, scale: 0.85, kind: 'deciduous', tint: ((i * 7 + j * 3) % 10) / 10 });
    }
  }
  return trees;
};
