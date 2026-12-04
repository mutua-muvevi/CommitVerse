import { rectCenter, type Rect } from '../core/math';
import type { BlockKind, CityBlock, DistrictInput, Facing } from '../core/types';
import { blockRect, buildableRect, centredOrigin, quarterLots, type GridOrigin } from './grid';
import { gilbertCurve } from './space-filling';

/**
 * District layout.
 *
 * 1. Every district works out how many blocks it needs (landmark towers get a
 *    whole block, other buildings share a block four to a block) plus parks.
 * 2. A near-square street grid with just enough blocks is walked along a
 *    space-filling (gilbert) curve, and each district takes the next run of
 *    cells. Runs of that curve are compact, contiguous blobs, so districts tile
 *    the grid without holes: the city stays dense.
 * 3. Inside a district, the tallest buildings take the blocks closest to the
 *    district's centre, so each district forms its own skyline peak, and parks
 *    take its outermost blocks.
 * 4. The few cells left at the end of the curve become garden squares.
 *
 * Everything is deterministic and works in grid units until the last step.
 */

export interface LayoutEntity {
  id: string;
  districtKey: string;
  height: number;
  landmark: boolean;
}

export interface LotAssignment {
  entityId: string;
  lot: Rect;
  facing: Facing;
  col: number;
  row: number;
  landmark: boolean;
}

export interface DistrictPlacement {
  key: string;
  /** Bounding rectangle of the district's blocks. */
  rect: Rect;
  /** Where the district's label goes: the front of its most central block. */
  labelPoint: { x: number; z: number };
  buildingCount: number;
}

export interface LayoutResult {
  cols: number;
  rows: number;
  origin: GridOrigin;
  blocks: CityBlock[];
  assignments: LotAssignment[];
  /** Lots inside building blocks that nothing was assigned to: become pocket parks. */
  emptyLots: Rect[];
  districts: DistrictPlacement[];
}

const LOTS_PER_BLOCK = 4;

interface DistrictPlan {
  key: string;
  landmarks: LayoutEntity[];
  others: LayoutEntity[];
  buildingBlocks: number;
  parkBlocks: number;
}

const planDistrict = (key: string, entities: LayoutEntity[]): DistrictPlan => {
  const sorted = [...entities].sort((a, b) => b.height - a.height || a.id.localeCompare(b.id));
  const landmarks = sorted.filter((e) => e.landmark);
  const others = sorted.filter((e) => !e.landmark);
  const buildingBlocks = landmarks.length + Math.ceil(others.length / LOTS_PER_BLOCK);
  // Dense districts: one park per ~8 blocks of buildings, none for small districts.
  const parkBlocks = buildingBlocks >= 5 ? Math.max(1, Math.round(buildingBlocks / 8)) : 0;
  return { key, landmarks, others, buildingBlocks, parkBlocks };
};

/** A lot's entrance faces whichever edge of `area` it sits nearest to. */
const facingForLot = (lot: Rect, area: Rect): Facing => {
  const lc = rectCenter(lot);
  const bc = rectCenter(area);
  const dx = lc.x - bc.x;
  const dz = lc.z - bc.z;
  if (Math.abs(dz) >= Math.abs(dx)) return dz >= 0 ? 0 : 2;
  return dx >= 0 ? 1 : 3;
};

export const layoutDistricts = (
  districts: readonly DistrictInput[],
  entities: readonly LayoutEntity[],
): LayoutResult => {
  const byDistrict = new Map<string, LayoutEntity[]>();
  for (const district of districts) byDistrict.set(district.key, []);
  for (const entity of entities) {
    const list = byDistrict.get(entity.districtKey);
    if (!list) throw new Error(`Entity "${entity.id}" references unknown district "${entity.districtKey}"`);
    list.push(entity);
  }

  const plans = districts
    .map((d) => planDistrict(d.key, byDistrict.get(d.key) ?? []))
    .filter((p) => p.buildingBlocks > 0);

  const total = plans.reduce((sum, p) => sum + p.buildingBlocks + p.parkBlocks, 0);
  const cols = Math.max(1, Math.ceil(Math.sqrt(total)));
  const rows = Math.max(1, Math.ceil(total / cols));
  const curve = gilbertCurve(cols, rows);
  const origin = centredOrigin(cols, rows);

  const blockKinds = new Map<string, { kind: BlockKind; districtKey: string | null }>();
  const cellKey = (col: number, row: number) => `${col}:${row}`;
  const assignments: LotAssignment[] = [];
  const emptyLots: Rect[] = [];
  const placements: DistrictPlacement[] = [];

  let cursor = 0;
  for (const plan of plans) {
    const run = curve.slice(cursor, cursor + plan.buildingBlocks + plan.parkBlocks);
    cursor += run.length;

    // Centre of the district in grid units; cells ordered from the centre outwards.
    const gx = run.reduce((s, [c]) => s + c + 0.5, 0) / run.length;
    const gz = run.reduce((s, [, r]) => s + r + 0.5, 0) / run.length;
    const cells = run
      .map(([col, row]) => ({ col, row, d: (col + 0.5 - gx) ** 2 + (row + 0.5 - gz) ** 2 }))
      .sort((a, b) => a.d - b.d || a.row - b.row || a.col - b.col);

    const rects = cells.map((c) => blockRect(c.col, c.row, origin));
    const districtRect: Rect = {
      minX: Math.min(...rects.map((r) => r.minX)),
      minZ: Math.min(...rects.map((r) => r.minZ)),
      maxX: Math.max(...rects.map((r) => r.maxX)),
      maxZ: Math.max(...rects.map((r) => r.maxZ)),
    };
    const centre = {
      x: origin.x + gx * (blockRect(1, 0, origin).minX - blockRect(0, 0, origin).minX),
      z: origin.z + gz * (blockRect(0, 1, origin).minZ - blockRect(0, 0, origin).minZ),
    };

    let next = 0;
    // Landmarks: one whole block each, most central first, facing away from the centre.
    for (const entity of plan.landmarks) {
      const cell = cells[next++]!;
      const block = blockRect(cell.col, cell.row, origin);
      blockKinds.set(cellKey(cell.col, cell.row), { kind: 'buildings', districtKey: plan.key });
      const lot = buildableRect(block);
      assignments.push({
        entityId: entity.id,
        lot,
        facing: facingForLot(lot, { minX: centre.x, maxX: centre.x, minZ: centre.z, maxZ: centre.z }),
        col: cell.col,
        row: cell.row,
        landmark: true,
      });
    }

    // Everything else: four lots per block, the tallest closest to the centre.
    const lotPool: Array<{ lot: Rect; block: Rect; col: number; row: number; d: number }> = [];
    const otherBlocks = Math.ceil(plan.others.length / LOTS_PER_BLOCK);
    for (let i = 0; i < otherBlocks; i += 1) {
      const cell = cells[next++]!;
      const block = blockRect(cell.col, cell.row, origin);
      blockKinds.set(cellKey(cell.col, cell.row), { kind: 'buildings', districtKey: plan.key });
      for (const lot of quarterLots(block)) {
        const c = rectCenter(lot);
        lotPool.push({
          lot,
          block,
          col: cell.col,
          row: cell.row,
          d: (c.x - centre.x) ** 2 + (c.z - centre.z) ** 2,
        });
      }
    }
    lotPool.sort((a, b) => a.d - b.d || a.lot.minZ - b.lot.minZ || a.lot.minX - b.lot.minX);
    plan.others.forEach((entity, i) => {
      const slot = lotPool[i]!;
      assignments.push({
        entityId: entity.id,
        lot: slot.lot,
        facing: facingForLot(slot.lot, slot.block),
        col: slot.col,
        row: slot.row,
        landmark: false,
      });
    });
    for (let i = plan.others.length; i < lotPool.length; i += 1) emptyLots.push(lotPool[i]!.lot);

    // Outermost cells: the district's parks.
    for (; next < cells.length; next += 1) {
      const cell = cells[next]!;
      blockKinds.set(cellKey(cell.col, cell.row), { kind: 'park', districtKey: plan.key });
    }

    const labelBlock = rects[0]!;
    placements.push({
      key: plan.key,
      rect: districtRect,
      labelPoint: { x: (labelBlock.minX + labelBlock.maxX) / 2, z: labelBlock.maxZ - 6 },
      buildingCount: plan.landmarks.length + plan.others.length,
    });
  }

  // Cells left at the end of the curve become garden squares.
  const blocks: CityBlock[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const claimed = blockKinds.get(cellKey(col, row));
      blocks.push({
        id: `block-${col}-${row}`,
        col,
        row,
        rect: blockRect(col, row, origin),
        kind: claimed?.kind ?? 'plaza',
        districtKey: claimed?.districtKey ?? null,
      });
    }
  }

  return { cols, rows, origin, blocks, assignments, emptyLots, districts: placements };
};
