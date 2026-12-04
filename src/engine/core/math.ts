export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const inverseLerp = (a: number, b: number, value: number): number =>
  a === b ? 0 : (value - a) / (b - a);

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp(inverseLerp(edge0, edge1, x), 0, 1);
  return t * t * (3 - 2 * t);
};

export interface Rect {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export const rectsOverlap = (a: Rect, b: Rect, epsilon = 1e-6): boolean =>
  a.minX < b.maxX - epsilon &&
  a.maxX > b.minX + epsilon &&
  a.minZ < b.maxZ - epsilon &&
  a.maxZ > b.minZ + epsilon;

export const rectContains = (outer: Rect, inner: Rect, epsilon = 1e-6): boolean =>
  inner.minX >= outer.minX - epsilon &&
  inner.maxX <= outer.maxX + epsilon &&
  inner.minZ >= outer.minZ - epsilon &&
  inner.maxZ <= outer.maxZ + epsilon;

export const rectCenter = (rect: Rect): { x: number; z: number } => ({
  x: (rect.minX + rect.maxX) / 2,
  z: (rect.minZ + rect.maxZ) / 2,
});

export const rectFromCenter = (x: number, z: number, width: number, depth: number): Rect => ({
  minX: x - width / 2,
  maxX: x + width / 2,
  minZ: z - depth / 2,
  maxZ: z + depth / 2,
});
