import { rectCenter, type Rect } from '../core/math';
import type { CityBlock, Facing, Intersection, RoadSegment, SlotBlockInput } from '../core/types';

/**
 * Slot layout: every entity has a fixed cell in a fixed block.
 *
 * Built for chronological cities: a block is one calendar month whose columns
 * are weeks and whose rows are the days Monday → Sunday, months follow each
 * other along a street, and each year gets its own row of blocks along an
 * avenue. Nothing about calendars is hard-coded here, though: any data source
 * can describe blocks and slots.
 */

export const SLOT_GRID = {
  /** Distance between neighbouring lot centres. */
  lotPitch: 14,
  /** Gap between neighbouring lots. */
  lotGap: 1.5,
  sidewalkWidth: 4,
  /** Street between blocks of the same band. */
  roadWidth: 12,
  /** Avenue between bands. */
  avenueWidth: 18,
  /** Bands shorter than the widest one are completed with parks at least this wide. */
  minParkWidth: 40,
} as const;

export interface SlotEntity {
  id: string;
  slot: { block: string; column: number; row: number };
}

export interface SlotAssignment {
  entityId: string;
  lot: Rect;
  facing: Facing;
  chunkKey: string;
  blockKey: string;
}

export interface SlotLayoutResult {
  blocks: CityBlock[];
  /** Parks filling the end of shorter bands. */
  parkBlocks: CityBlock[];
  roads: RoadSegment[];
  intersections: Intersection[];
  /** Lot for every slotted entity, built or not. */
  lots: Map<string, SlotAssignment>;
  /** Rectangle of each input block, by key. */
  blockRects: Map<string, Rect>;
  bounds: Rect;
}

const facingWithin = (lot: Rect, block: Rect): Facing => {
  const lc = rectCenter(lot);
  const dists: Array<[number, Facing]> = [
    [block.maxZ - lc.z, 0],
    [block.maxX - lc.x, 1],
    [lc.z - block.minZ, 2],
    [lc.x - block.minX, 3],
  ];
  dists.sort((a, b) => a[0] - b[0]);
  return dists[0]![1];
};

const blockSize = (block: SlotBlockInput) => ({
  width: block.columns * SLOT_GRID.lotPitch + 2 * SLOT_GRID.sidewalkWidth,
  depth: block.rows * SLOT_GRID.lotPitch + 2 * SLOT_GRID.sidewalkWidth,
});

export const layoutSlots = (
  inputBlocks: readonly SlotBlockInput[],
  entities: readonly SlotEntity[],
): SlotLayoutResult => {
  const bands = [...new Set(inputBlocks.map((b) => b.band))].sort((a, b) => a - b);
  const { roadWidth, avenueWidth, sidewalkWidth, lotPitch, lotGap } = SLOT_GRID;

  // 1. Place blocks band by band (in local coordinates starting at 0,0).
  const placed: Array<{ input: SlotBlockInput; rect: Rect; bandIndex: number; order: number }> = [];
  const bandInfo: Array<{ top: number; depth: number; width: number; edges: number[] }> = [];
  let zCursor = avenueWidth;
  bands.forEach((band, bandIndex) => {
    const members = inputBlocks.filter((b) => b.band === band);
    const depth = Math.max(...members.map((b) => blockSize(b).depth));
    let xCursor = roadWidth;
    const edges = [roadWidth / 2];
    members.forEach((block, order) => {
      const { width, depth: d } = blockSize(block);
      const rect = { minX: xCursor, maxX: xCursor + width, minZ: zCursor, maxZ: zCursor + d };
      placed.push({ input: block, rect, bandIndex, order });
      xCursor += width + roadWidth;
      edges.push(xCursor - roadWidth / 2);
    });
    bandInfo.push({ top: zCursor, depth, width: xCursor - roadWidth / 2, edges });
    zCursor += depth + avenueWidth;
  });

  /** X of the last street of the widest band. */
  const totalWidth = Math.max(roadWidth, ...bandInfo.map((b) => b.width));
  const outerWidth = totalWidth + roadWidth / 2;
  const totalDepth = zCursor;

  // 2. Complete shorter bands with parks so the city edge stays straight.
  const parkRects: Array<{ rect: Rect; bandIndex: number }> = [];
  bandInfo.forEach((band, bandIndex) => {
    const start = band.width + roadWidth / 2;
    const end = totalWidth - roadWidth / 2;
    if (end - start >= SLOT_GRID.minParkWidth) {
      parkRects.push({
        rect: { minX: start, maxX: end, minZ: band.top, maxZ: band.top + band.depth },
        bandIndex,
      });
      band.edges.push(totalWidth);
    }
  });

  // 3. Centre everything on the origin.
  const ox = -outerWidth / 2;
  const oz = -totalDepth / 2;
  const shift = (r: Rect): Rect => ({
    minX: r.minX + ox,
    maxX: r.maxX + ox,
    minZ: r.minZ + oz,
    maxZ: r.maxZ + oz,
  });

  const blocks: CityBlock[] = placed.map((p) => ({
    id: `block-${p.input.key}`,
    col: p.order,
    row: p.bandIndex,
    rect: shift(p.rect),
    kind: 'buildings',
    districtKey: p.input.districtKey,
  }));
  const parkBlocks: CityBlock[] = parkRects.map((p, i) => ({
    id: `band-park-${i}`,
    col: -1,
    row: p.bandIndex,
    rect: shift(p.rect),
    kind: 'park',
    districtKey: null,
  }));

  // 4. Streets: avenues between bands, streets between blocks, an intersection at every junction.
  const roads: RoadSegment[] = [];
  const intersections: Intersection[] = [];
  const avenueZs = [avenueWidth / 2, ...bandInfo.map((b) => b.top + b.depth + avenueWidth / 2)];
  avenueZs.forEach((z, i) => {
    roads.push({
      id: `avenue-${i}`,
      x: ox + outerWidth / 2,
      z: z + oz,
      length: outerWidth,
      width: avenueWidth,
      axis: 'x',
    });
  });
  bandInfo.forEach((band, bandIndex) => {
    for (const x of band.edges) {
      roads.push({
        id: `street-${bandIndex}-${Math.round(x)}`,
        x: x + ox,
        z: band.top + band.depth / 2 + oz,
        length: band.depth,
        width: roadWidth,
        axis: 'z',
      });
    }
  });
  // Junctions on each avenue, merging street ends that nearly line up.
  avenueZs.forEach((z, i) => {
    const xs = [...(bandInfo[i - 1]?.edges ?? []), ...(bandInfo[i]?.edges ?? [])].sort((a, b) => a - b);
    const merged: number[] = [];
    for (const x of xs) {
      const last = merged[merged.length - 1];
      if (last === undefined || x - last > avenueWidth) merged.push(x);
    }
    merged.forEach((x, k) =>
      intersections.push({ id: `junction-${i}-${k}`, x: x + ox, z: z + oz, size: avenueWidth }),
    );
  });

  // 5. Lots.
  const blockRects = new Map(placed.map((p) => [p.input.key, shift(p.rect)]));
  const blockOf = new Map(placed.map((p) => [p.input.key, p]));
  const lots = new Map<string, SlotAssignment>();
  for (const entity of entities) {
    const p = blockOf.get(entity.slot.block);
    if (!p) throw new Error(`Entity "${entity.id}" references unknown block "${entity.slot.block}"`);
    const { column, row } = entity.slot;
    if (column < 0 || column >= p.input.columns || row < 0 || row >= p.input.rows) {
      throw new Error(`Entity "${entity.id}" has a slot outside block "${p.input.key}"`);
    }
    const rect = blockRects.get(p.input.key)!;
    const minX = rect.minX + sidewalkWidth + column * lotPitch + lotGap / 2;
    const minZ = rect.minZ + sidewalkWidth + row * lotPitch + lotGap / 2;
    const lot = { minX, minZ, maxX: minX + lotPitch - lotGap, maxZ: minZ + lotPitch - lotGap };
    lots.set(entity.id, {
      entityId: entity.id,
      lot,
      facing: facingWithin(lot, rect),
      chunkKey: `${p.bandIndex}:${Math.floor(p.order / 3)}`,
      blockKey: p.input.key,
    });
  }

  return {
    blocks,
    parkBlocks,
    roads,
    intersections,
    lots,
    blockRects,
    bounds: shift({ minX: 0, minZ: 0, maxX: outerWidth, maxZ: totalDepth }),
  };
};
