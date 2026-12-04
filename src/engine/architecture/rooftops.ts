import type { Rng } from '../core/random';
import type { GeometryBuilder, MaterialKey } from './geometry-builder';
import { insetPolygon, polygonBounds, scalePolygon, type Polygon } from './polygons';
import { CROWN_LIGHT_THRESHOLD, type ArchitectureSpec } from './spec';

/**
 * Reusable rooftop and facade details shared by every architectural family.
 * All helpers are no-ops at low detail unless stated otherwise.
 */

/** Low wall around the roof edge. */
export const parapet = (
  b: GeometryBuilder,
  roof: Polygon,
  y: number,
  height = 1.1,
  material: MaterialKey = 'concrete',
): void => {
  b.walls(material, roof, y, y + height, { facadeUv: false });
  // Inner face so the parapet does not look paper-thin from above.
  b.walls(material, insetPolygon(roof, 0.35), y, y + height, { facadeUv: false });
  b.cap(material, roof, y + height);
};

/** Thin emissive band around a roof edge: a lit crown. */
export const crownLight = (b: GeometryBuilder, roof: Polygon, y: number, height = 0.6): void => {
  b.walls('accent', scalePolygon(roof, 1.006), y, y + height, { facadeUv: false });
};

/** HVAC boxes and stair cores scattered on a roof. */
export const mechanicalPlant = (b: GeometryBuilder, roof: Polygon, y: number, rng: Rng): void => {
  const { minX, maxX, minZ, maxZ } = polygonBounds(insetPolygon(roof, 2));
  const w = maxX - minX;
  const d = maxZ - minZ;
  if (w < 3 || d < 3) return;
  const count = rng.int(2, 4);
  for (let i = 0; i < count; i += 1) {
    const bw = rng.range(2, Math.min(7, w * 0.4));
    const bd = rng.range(2, Math.min(6, d * 0.4));
    const cx = rng.range(minX + bw / 2, maxX - bw / 2);
    const cz = rng.range(minZ + bd / 2, maxZ - bd / 2);
    b.box(rng.chance(0.5) ? 'concrete' : 'metal', cx, y, cz, bw, rng.range(1.6, 3.4), bd);
  }
};

export const waterTank = (b: GeometryBuilder, x: number, y: number, z: number, rng: Rng): void => {
  const r = rng.range(1.2, 1.8);
  // Legs, tank, conical lid.
  b.box('metal', x, y, z, r * 1.6, 1.4, r * 1.6);
  b.cylinder('roof', x, y + 1.4, z, r, 3.2, 10);
  b.cone('metal', x, y + 4.6, z, r * 1.05, 1.1, 10);
};

/** Antenna mast with a warning light on top. */
export const antenna = (b: GeometryBuilder, x: number, y: number, z: number, height: number): void => {
  b.cylinder('metal', x, y, z, 0.9, height * 0.25, 6);
  b.cylinder('metal', x, y + height * 0.25, z, 0.35, height * 0.75, 6);
  b.box('accent', x, y + height - 0.6, z, 0.7, 0.7, 0.7);
};

/** Tapering spire. Always emitted (it defines the silhouette even at low detail). */
export const spire = (b: GeometryBuilder, y: number, baseRadius: number, height: number): void => {
  b.cone('metal', 0, y, 0, baseRadius, height, 8, 0.05);
};

/** Helipad: dark disc with a light ring. */
export const helipad = (b: GeometryBuilder, y: number, radius: number): void => {
  b.cylinder('roof', 0, y, 0, radius, 0.4, 16);
  b.cylinder('accent', 0, y + 0.4, 0, radius * 0.92, 0.05, 16);
  b.cylinder('concrete', 0, y + 0.4, 0, radius * 0.85, 0.08, 16);
};

/** Green roof with planters and shrubs. */
export const roofGarden = (b: GeometryBuilder, roof: Polygon, y: number, rng: Rng): void => {
  const bed = insetPolygon(roof, 1.4);
  b.cap('garden', bed, y + 0.25);
  b.walls('concrete', bed, y, y + 0.25, { facadeUv: false });
  const { minX, maxX, minZ, maxZ } = polygonBounds(insetPolygon(bed, 1.5));
  if (maxX - minX < 2 || maxZ - minZ < 2) return;
  const shrubs = rng.int(3, 8);
  for (let i = 0; i < shrubs; i += 1) {
    const x = rng.range(minX, maxX);
    const z = rng.range(minZ, maxZ);
    const r = rng.range(0.7, 1.5);
    b.cylinder('metal', x, y + 0.25, z, 0.12, r * 0.8, 4);
    b.cone('garden', x, y + 0.25 + r * 0.5, z, r, r * 2.2, 7);
  }
};

/**
 * Sky garden: a recessed, fully planted double-height floor partway up a
 * tower, as on Chengdu's and Singapore's green towers. Writes the walls for
 * [y, y + height] itself, so callers skip that span.
 */
export const skyGarden = (
  b: GeometryBuilder,
  outer: Polygon,
  y: number,
  height: number,
  rng: Rng,
  smooth = false,
): void => {
  const { minX, maxX, minZ, maxZ } = polygonBounds(outer);
  const recess = Math.min(2.4, Math.min(maxX - minX, maxZ - minZ) * 0.14);
  const core = insetPolygon(outer, recess);
  b.walls('glass', core, y, y + height, { smooth });
  b.cap('garden', outer, y + 0.3);
  b.walls('concrete', outer, y, y + 0.3, { facadeUv: false });
  b.walls('concrete', outer, y + height - 0.6, y + height, { facadeUv: false });
  // Trees and shrubs along the ledge.
  const ring = insetPolygon(outer, recess * 0.45);
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const c = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const count = Math.max(1, Math.floor(len / 3.2));
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const x = a[0] + (c[0] - a[0]) * t;
      const z = a[1] + (c[1] - a[1]) * t;
      const r = rng.range(0.7, 1.15);
      b.cone('garden', x, y + 0.3, z, r, r * rng.range(1.6, 2.4), 6);
    }
  }
};

/** Planter box on a balcony. */
export const planter = (
  b: GeometryBuilder,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
): void => {
  b.box('concrete', x, y, z, width, 0.45, depth);
  b.box('garden', x, y + 0.45, z, width * 0.94, 0.55, depth * 0.85);
};

/** Entrance canopy over the main door on the building's +Z face. */
export const entranceCanopy = (b: GeometryBuilder, width: number, depth: number): void => {
  const w = Math.min(9, width * 0.45);
  const canopyDepth = 2;
  b.box('metal', 0, 4.4, depth / 2 + canopyDepth / 2, w, 0.35, canopyDepth);
  b.box('accent', 0, 4.3, depth / 2 + canopyDepth / 2, w * 0.92, 0.1, canopyDepth * 0.7);
  // Recessed lobby glazing.
  b.box('glass', 0, 0, depth / 2 - 0.2, w * 0.8, 4.3, 0.5);
};

/** Standard roof finish: parapet, plant, maybe a crown light, tank or antenna. */
export const standardRoof = (
  b: GeometryBuilder,
  roof: Polygon,
  y: number,
  spec: ArchitectureSpec,
  rng: Rng,
): void => {
  if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, roof, y - 0.8);
  if (spec.detail === 'low') {
    b.cap('roof', roof, y);
    return;
  }
  b.cap('roof', roof, y);
  parapet(b, roof, y);
  mechanicalPlant(b, roof, y, rng);
  const { minX, maxX, minZ, maxZ } = polygonBounds(roof);
  if (spec.height < 70 && rng.chance(0.35) && maxX - minX > 10) {
    waterTank(b, minX + 3, y, minZ + 3, rng);
  }
  if (rng.chance(spec.landmark ? 0.6 : 0.2)) {
    antenna(
      b,
      (minX + maxX) / 2 + rng.range(-1, 1),
      y,
      (minZ + maxZ) / 2,
      Math.min(28, spec.height * 0.12 + 6),
    );
  }
};
