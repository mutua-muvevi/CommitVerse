import { rectCenter, type Rect } from '../core/math';
import type { BlockKind, CityBlock, DistrictInput, Facing } from '../core/types';
import { blockRect, centredOrigin, quarterLots, buildableRect, type GridOrigin } from './grid';

/**
 * District layout.
 *
 * 1. Every district works out how many blocks it needs (landmark towers get a
 *    whole block, other buildings share a block four to a block) plus parks.
 * 2. Each district becomes a near-square rectangle of blocks, and the
 *    rectangles are shelf-packed into one street grid.
 * 3. Inside a district, the tallest buildings take the blocks closest to the
 *    district centre, so each district forms its own little skyline peak.
 * 4. Grid cells no district claimed become parks or plazas, so the city never
 *    has holes in it.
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
  /** Inclusive-exclusive grid cell range. */
  col: number;
  row: number;
  cols: number;
  rows: number;
  rect: Rect;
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
  cols: number;
  rows: number;
  col: number;
  row: number;
}

const planDistrict = (key: string, entities: LayoutEntity[]): DistrictPlan => {
  const sorted = [...entities].sort((a, b) => b.height - a.height || a.id.localeCompare(b.id));
  const landmarks = sorted.filter((e) => e.landmark);
  const others = sorted.filter((e) => !e.landmark);
  const buildingBlocks = landmarks.length + Math.ceil(others.length / LOTS_PER_BLOCK);
  const parkBlocks = buildingBlocks >= 3 ? Math.max(1, Math.round(buildingBlocks / 5)) : 0;
  const cells = buildingBlocks + parkBlocks;
  const cols = Math.ceil(Math.sqrt(cells));
  const rows = Math.ceil(cells / cols);
  return { key, landmarks, others, buildingBlocks, parkBlocks, cols, rows, col: 0, row: 0 };
};

/** Shelf packing: tallest rectangles first, rows no wider than the target width. */
const packDistricts = (plans: DistrictPlan[]): { cols: number; rows: number } => {
  const totalCells = plans.reduce((sum, p) => sum + p.cols * p.rows, 0);
  const widest = plans.reduce((max, p) => Math.max(max, p.cols), 0);
  const targetWidth = Math.max(widest, Math.ceil(Math.sqrt(totalCells * 1.3)));

  const order = [...plans].sort((a, b) => b.rows - a.rows || b.cols - a.cols || a.key.localeCompare(b.key));
  let cursorCol = 0;
  let shelfRow = 0;
  let shelfHeight = 0;
  let usedCols = 0;

  for (const plan of order) {
    if (cursorCol > 0 && cursorCol + plan.cols > targetWidth) {
      shelfRow += shelfHeight;
      cursorCol = 0;
      shelfHeight = 0;
    }
    plan.col = cursorCol;
    plan.row = shelfRow;
    cursorCol += plan.cols;
    shelfHeight = Math.max(shelfHeight, plan.rows);
    usedCols = Math.max(usedCols, cursorCol);
  }

  return { cols: Math.max(1, usedCols), rows: Math.max(1, shelfRow + shelfHeight) };
};

/** Cells of a district rectangle, closest to its centre first. */
const cellsByCentrality = (plan: DistrictPlan): Array<{ col: number; row: number }> => {
  const cx = plan.col + plan.cols / 2;
  const cz = plan.row + plan.rows / 2;
  const cells: Array<{ col: number; row: number; d: number }> = [];
  for (let r = 0; r < plan.rows; r += 1) {
    for (let c = 0; c < plan.cols; c += 1) {
      const col = plan.col + c;
      const row = plan.row + r;
      const d = (col + 0.5 - cx) ** 2 + (row + 0.5 - cz) ** 2;
      cells.push({ col, row, d });
    }
  }
  return cells.sort((a, b) => a.d - b.d || a.row - b.row || a.col - b.col);
};

/** A lot's entrance faces whichever block edge it sits nearest to. */
const facingForLot = (lot: Rect, block: Rect): Facing => {
  const lc = rectCenter(lot);
  const bc = rectCenter(block);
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

  const { cols, rows } = packDistricts(plans);
  const origin = centredOrigin(cols, rows);

  const blockKinds = new Map<string, { kind: BlockKind; districtKey: string | null }>();
  const cellKey = (col: number, row: number) => `${col}:${row}`;
  const assignments: LotAssignment[] = [];
  const emptyLots: Rect[] = [];
  const placements: DistrictPlacement[] = [];

  for (const plan of plans) {
    const cells = cellsByCentrality(plan);
    const first = blockRect(plan.col, plan.row, origin);
    const last = blockRect(plan.col + plan.cols - 1, plan.row + plan.rows - 1, origin);
    const districtRect: Rect = { minX: first.minX, minZ: first.minZ, maxX: last.maxX, maxZ: last.maxZ };
    const districtCentre = rectCenter(districtRect);

    let cursor = 0;

    // Landmarks: one whole block each, most central first.
    for (const entity of plan.landmarks) {
      const cell = cells[cursor++]!;
      const block = blockRect(cell.col, cell.row, origin);
      blockKinds.set(cellKey(cell.col, cell.row), { kind: 'buildings', districtKey: plan.key });
      assignments.push({
        entityId: entity.id,
        lot: buildableRect(block),
        // Landmarks face away from the district centre, towards the outer streets.
        facing: facingForLot(buildableRect(block), districtRect),
        col: cell.col,
        row: cell.row,
        landmark: true,
      });
    }

    // Everything else: four lots per block, the tallest closest to the centre.
    const lotPool: Array<{ lot: Rect; block: Rect; col: number; row: number; d: number }> = [];
    const otherBlocks = Math.ceil(plan.others.length / LOTS_PER_BLOCK);
    for (let i = 0; i < otherBlocks; i += 1) {
      const cell = cells[cursor++]!;
      const block = blockRect(cell.col, cell.row, origin);
      blockKinds.set(cellKey(cell.col, cell.row), { kind: 'buildings', districtKey: plan.key });
      for (const lot of quarterLots(block)) {
        const c = rectCenter(lot);
        const d = (c.x - districtCentre.x) ** 2 + (c.z - districtCentre.z) ** 2;
        lotPool.push({ lot, block, col: cell.col, row: cell.row, d });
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

    // Remaining district cells: parks first, then plazas.
    let parksLeft = plan.parkBlocks;
    for (; cursor < cells.length; cursor += 1) {
      const cell = cells[cursor]!;
      const kind: BlockKind = parksLeft > 0 ? 'park' : 'plaza';
      if (kind === 'park') parksLeft -= 1;
      blockKinds.set(cellKey(cell.col, cell.row), { kind, districtKey: plan.key });
    }

    placements.push({
      key: plan.key,
      col: plan.col,
      row: plan.row,
      cols: plan.cols,
      rows: plan.rows,
      rect: districtRect,
      buildingCount: plan.landmarks.length + plan.others.length,
    });
  }

  // Unclaimed cells become public parks (alternating with plazas for variety).
  const blocks: CityBlock[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const claimed = blockKinds.get(cellKey(col, row));
      const kind: BlockKind = claimed?.kind ?? ((col + row) % 3 === 0 ? 'plaza' : 'park');
      blocks.push({
        id: `block-${col}-${row}`,
        col,
        row,
        rect: blockRect(col, row, origin),
        kind,
        districtKey: claimed?.districtKey ?? null,
      });
    }
  }

  return { cols, rows, origin, blocks, assignments, emptyLots, districts: placements };
};
