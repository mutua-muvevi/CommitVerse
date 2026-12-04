/**
 * 2D footprint polygons in the XZ plane. Points are [x, z], counter-clockwise
 * when viewed from above, centred on the origin.
 */
export type Vec2 = readonly [number, number];
export type Polygon = readonly Vec2[];

export const rectangle = (width: number, depth: number): Polygon => {
  const hw = width / 2;
  const hd = depth / 2;
  return [
    [-hw, -hd],
    [-hw, hd],
    [hw, hd],
    [hw, -hd],
  ];
};

/** Rectangle with 45° chamfered corners. */
export const chamferedRectangle = (width: number, depth: number, chamfer: number): Polygon => {
  const hw = width / 2;
  const hd = depth / 2;
  const c = Math.min(chamfer, hw * 0.9, hd * 0.9);
  return [
    [-hw + c, -hd],
    [-hw, -hd + c],
    [-hw, hd - c],
    [-hw + c, hd],
    [hw - c, hd],
    [hw, hd - c],
    [hw, -hd + c],
    [hw - c, -hd],
  ];
};

export const ellipse = (radiusX: number, radiusZ: number, segments: number): Polygon => {
  const points: Vec2[] = [];
  for (let i = 0; i < segments; i += 1) {
    // Negative angle keeps the same winding as the rectangles above.
    const a = -(i / segments) * Math.PI * 2;
    points.push([Math.cos(a) * radiusX, Math.sin(a) * radiusZ]);
  }
  return points;
};

export const scalePolygon = (polygon: Polygon, sx: number, sz: number = sx): Polygon =>
  polygon.map(([x, z]) => [x * sx, z * sz] as const);

export const rotatePolygon = (polygon: Polygon, angle: number): Polygon => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return polygon.map(([x, z]) => [x * c + z * s, -x * s + z * c] as const);
};

export const translatePolygon = (polygon: Polygon, dx: number, dz: number): Polygon =>
  polygon.map(([x, z]) => [x + dx, z + dz] as const);

/** Moves every edge outward by `distance` (approximate: scales about the centroid). */
export const insetPolygon = (polygon: Polygon, distance: number): Polygon => {
  const { minX, maxX, minZ, maxZ } = polygonBounds(polygon);
  const w = maxX - minX;
  const d = maxZ - minZ;
  const sx = Math.max(0.05, (w - 2 * distance) / w);
  const sz = Math.max(0.05, (d - 2 * distance) / d);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  return polygon.map(([x, z]) => [cx + (x - cx) * sx, cz + (z - cz) * sz] as const);
};

export const polygonBounds = (
  polygon: Polygon,
): { minX: number; maxX: number; minZ: number; maxZ: number } => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of polygon) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return { minX, maxX, minZ, maxZ };
};

export const perimeter = (polygon: Polygon): number => {
  let total = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
};
