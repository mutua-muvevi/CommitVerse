import type { Rect } from '../core/math';

/**
 * Street grid geometry.
 *
 * The city sits on a regular grid: square blocks separated by roads. Road
 * centre lines run along x = col * pitch and z = row * pitch, and block
 * (col, row) sits between them. Keeping the grid regular makes it trivial to
 * guarantee that buildings never overlap roads or one another.
 */
export const GRID = {
  /** Block edge length including its sidewalk, in metres. */
  blockSize: 64,
  roadWidth: 16,
  sidewalkWidth: 4,
  /** Gap between neighbouring lots inside a block. */
  lotGap: 3,
  /** Blocks per chunk edge, for geometry batching and culling. */
  chunkSpan: 3,
} as const;

export const PITCH = GRID.blockSize + GRID.roadWidth;

export interface GridOrigin {
  /** World X of grid line col = 0. */
  x: number;
  /** World Z of grid line row = 0. */
  z: number;
}

export const blockRect = (col: number, row: number, origin: GridOrigin): Rect => {
  const minX = origin.x + col * PITCH + GRID.roadWidth / 2;
  const minZ = origin.z + row * PITCH + GRID.roadWidth / 2;
  return { minX, minZ, maxX: minX + GRID.blockSize, maxZ: minZ + GRID.blockSize };
};

/** The part of a block inside its sidewalk. */
export const buildableRect = (block: Rect): Rect => ({
  minX: block.minX + GRID.sidewalkWidth,
  minZ: block.minZ + GRID.sidewalkWidth,
  maxX: block.maxX - GRID.sidewalkWidth,
  maxZ: block.maxZ - GRID.sidewalkWidth,
});

/** Splits a block's buildable area into a 2 × 2 set of lots, ordered [row][col]. */
export const quarterLots = (block: Rect): Rect[] => {
  const area = buildableRect(block);
  const size = (area.maxX - area.minX - GRID.lotGap) / 2;
  const lots: Rect[] = [];
  for (let lz = 0; lz < 2; lz += 1) {
    for (let lx = 0; lx < 2; lx += 1) {
      const minX = area.minX + lx * (size + GRID.lotGap);
      const minZ = area.minZ + lz * (size + GRID.lotGap);
      lots.push({ minX, minZ, maxX: minX + size, maxZ: minZ + size });
    }
  }
  return lots;
};

export const chunkKeyFor = (col: number, row: number): string =>
  `${Math.floor(col / GRID.chunkSpan)}:${Math.floor(row / GRID.chunkSpan)}`;

/** Centred origin for a grid of the given size. */
export const centredOrigin = (cols: number, rows: number): GridOrigin => ({
  x: -(cols * PITCH) / 2,
  z: -(rows * PITCH) / 2,
});
