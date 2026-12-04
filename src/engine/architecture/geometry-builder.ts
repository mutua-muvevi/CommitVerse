import { ShapeUtils, Vector2 } from 'three';
import { polygonBounds, type Polygon, type Vec2 } from './polygons';

/**
 * Accumulates triangles for many buildings, sorted by material.
 *
 * Every vertex carries the building's index, light level and district so that
 * one merged draw call per material can still support picking, hover
 * highlighting, district filtering and per-building window lighting in the
 * shader. Geometry is written in building-local space and transformed into
 * world space on the fly.
 */

export const MATERIAL_KEYS = [
  'glass',
  'office',
  'residential',
  'concrete',
  'metal',
  'accent',
  'garden',
  'roof',
] as const;
export type MaterialKey = (typeof MATERIAL_KEYS)[number];

/** Materials whose UVs map to the facade texture grid (bays × floors). */
export const FACADE_MATERIALS: ReadonlySet<MaterialKey> = new Set(['glass', 'office', 'residential']);

/** Facade texture grid: one texture repeat covers this many bays and floors. */
export const FACADE_TILE = { bays: 8, floors: 8, bayWidth: 3, floorHeight: 3.6 } as const;

export interface MaterialBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  /** [buildingIndex, light, districtIndex] per vertex. */
  meta: number[];
}

export interface BuildingContext {
  index: number;
  x: number;
  z: number;
  rotation: number;
  light: number;
  district: number;
  /** Per-building facade texture offset, so lit-window patterns differ. */
  uvOffset: Vec2;
}

type Vec3 = readonly [number, number, number];
type Rgb = readonly [number, number, number];

const createBuffers = (): MaterialBuffers => ({
  positions: [],
  normals: [],
  uvs: [],
  colors: [],
  meta: [],
});

export const hexToRgb = (hex: string): Rgb => {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  // Convert sRGB to linear so vertex colours match three's colour management.
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return [toLinear((value >> 16) & 255), toLinear((value >> 8) & 255), toLinear(value & 255)];
};

const defaultTints = (): Record<MaterialKey, Rgb> =>
  Object.fromEntries(MATERIAL_KEYS.map((k) => [k, [1, 1, 1] as Rgb])) as Record<MaterialKey, Rgb>;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
};

export interface WallOptions {
  /** Facade UV mapping (bays/floors). Defaults to true for facade materials. */
  facadeUv?: boolean;
  /** Use smooth (per-vertex radial) normals: for curved walls. */
  smooth?: boolean;
}

export class GeometryBuilder {
  readonly buffers: Record<MaterialKey, MaterialBuffers>;
  private ctx: BuildingContext = {
    index: 0,
    x: 0,
    z: 0,
    rotation: 0,
    light: 0,
    district: 0,
    uvOffset: [0, 0],
  };
  private cos = 1;
  private sin = 0;
  private tints: Record<MaterialKey, Rgb> = defaultTints();

  constructor() {
    this.buffers = Object.fromEntries(MATERIAL_KEYS.map((k) => [k, createBuffers()])) as Record<
      MaterialKey,
      MaterialBuffers
    >;
  }

  /** Starts a new building. `tints` colours each material for this building. */
  begin(ctx: BuildingContext, tints: Partial<Record<MaterialKey, string>> = {}): void {
    this.ctx = ctx;
    this.cos = Math.cos(ctx.rotation);
    this.sin = Math.sin(ctx.rotation);
    this.tints = defaultTints();
    for (const key of MATERIAL_KEYS) {
      const hex = tints[key];
      if (hex) this.tints[key] = hexToRgb(hex);
    }
  }

  /** Overrides one material's tint for the rest of the current building. */
  setTint(material: MaterialKey, hex: string): void {
    this.tints[material] = hexToRgb(hex);
  }

  vertexCount(material?: MaterialKey): number {
    if (material) return this.buffers[material].positions.length / 3;
    return MATERIAL_KEYS.reduce((sum, k) => sum + this.buffers[k].positions.length / 3, 0);
  }

  private toWorld(p: Vec3): Vec3 {
    return [
      this.ctx.x + p[0] * this.cos + p[2] * this.sin,
      p[1],
      this.ctx.z - p[0] * this.sin + p[2] * this.cos,
    ];
  }

  private rotateNormal(n: Vec3): Vec3 {
    return [n[0] * this.cos + n[2] * this.sin, n[1], -n[0] * this.sin + n[2] * this.cos];
  }

  private pushVertex(material: MaterialKey, p: Vec3, n: Vec3, uv: Vec2): void {
    const b = this.buffers[material];
    const w = this.toWorld(p);
    const wn = this.rotateNormal(n);
    b.positions.push(w[0], w[1], w[2]);
    b.normals.push(wn[0], wn[1], wn[2]);
    b.uvs.push(uv[0], uv[1]);
    const tint = this.tints[material];
    b.colors.push(tint[0], tint[1], tint[2]);
    b.meta.push(this.ctx.index, this.ctx.light, this.ctx.district);
  }

  /**
   * Adds a triangle. Winding is corrected automatically so that the front face
   * points along `facing` (the intended outward direction).
   */
  triangle(
    material: MaterialKey,
    a: Vec3,
    b: Vec3,
    c: Vec3,
    facing: Vec3,
    uvs: readonly [Vec2, Vec2, Vec2],
    normals?: readonly [Vec3, Vec3, Vec3],
  ): void {
    const face = cross(sub(b, a), sub(c, a));
    const flip = dot(face, facing) < 0;
    const n = normals ?? [facing, facing, facing];
    if (flip) {
      this.pushVertex(material, a, n[0], uvs[0]);
      this.pushVertex(material, c, n[2], uvs[2]);
      this.pushVertex(material, b, n[1], uvs[1]);
    } else {
      this.pushVertex(material, a, n[0], uvs[0]);
      this.pushVertex(material, b, n[1], uvs[1]);
      this.pushVertex(material, c, n[2], uvs[2]);
    }
  }

  private facadeU(distance: number): number {
    return distance / (FACADE_TILE.bayWidth * FACADE_TILE.bays) + this.ctx.uvOffset[0];
  }

  private facadeV(y: number): number {
    return y / (FACADE_TILE.floorHeight * FACADE_TILE.floors) + this.ctx.uvOffset[1];
  }

  /**
   * Walls lofted between two polygons with the same vertex count. Equal
   * polygons give a straight prism; scaled or rotated ones give tapering or
   * twisting walls.
   */
  loft(
    material: MaterialKey,
    bottom: Polygon,
    top: Polygon,
    y0: number,
    y1: number,
    options: WallOptions = {},
  ): void {
    const facadeUv = options.facadeUv ?? FACADE_MATERIALS.has(material);
    const count = bottom.length;
    const centreB = centroid(bottom);
    const centreT = centroid(top);
    let distB = 0;
    let distT = 0;

    for (let i = 0; i < count; i += 1) {
      const b0 = bottom[i]!;
      const b1 = bottom[(i + 1) % count]!;
      const t0 = top[i]!;
      const t1 = top[(i + 1) % count]!;
      const lenB = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]);
      const lenT = Math.hypot(t1[0] - t0[0], t1[1] - t0[1]);

      const A: Vec3 = [b0[0], y0, b0[1]];
      const B: Vec3 = [b1[0], y0, b1[1]];
      const C: Vec3 = [t1[0], y1, t1[1]];
      const D: Vec3 = [t0[0], y1, t0[1]];

      // Outward direction: away from the polygon centre, at mid-height.
      const mid: Vec3 = [(A[0] + B[0] + C[0] + D[0]) / 4, 0, (A[2] + B[2] + C[2] + D[2]) / 4];
      const centre: Vec3 = [(centreB[0] + centreT[0]) / 2, 0, (centreB[1] + centreT[1]) / 2];
      let facing = normalize(cross(sub(B, A), sub(D, A)));
      const outward = sub(mid, centre);
      if (dot(facing, outward) < 0) facing = [-facing[0], -facing[1], -facing[2]];

      let uvA: Vec2;
      let uvB: Vec2;
      let uvC: Vec2;
      let uvD: Vec2;
      if (facadeUv) {
        // Snap every face to whole bays so window columns line up with edges.
        const baysB = Math.max(1, Math.round(lenB / FACADE_TILE.bayWidth)) * FACADE_TILE.bayWidth;
        const baysT = Math.max(1, Math.round(lenT / FACADE_TILE.bayWidth)) * FACADE_TILE.bayWidth;
        uvA = [this.facadeU(distB), this.facadeV(y0)];
        uvB = [this.facadeU(distB + baysB), this.facadeV(y0)];
        uvC = [this.facadeU(distT + baysT), this.facadeV(y1)];
        uvD = [this.facadeU(distT), this.facadeV(y1)];
        distB += baysB;
        distT += baysT;
      } else {
        uvA = [0, 0];
        uvB = [lenB / 4, 0];
        uvC = [lenT / 4, (y1 - y0) / 4];
        uvD = [0, (y1 - y0) / 4];
      }

      if (options.smooth) {
        const radial = (p: Vec2, c: Vec2): Vec3 => normalize([p[0] - c[0], 0, p[1] - c[1]]);
        const nA = radial(b0, centreB);
        const nB = radial(b1, centreB);
        const nC = radial(t1, centreT);
        const nD = radial(t0, centreT);
        this.triangle(material, A, B, C, facing, [uvA, uvB, uvC], [nA, nB, nC]);
        this.triangle(material, A, C, D, facing, [uvA, uvC, uvD], [nA, nC, nD]);
      } else {
        this.triangle(material, A, B, C, facing, [uvA, uvB, uvC]);
        this.triangle(material, A, C, D, facing, [uvA, uvC, uvD]);
      }
    }
  }

  /** Straight vertical walls around a polygon. */
  walls(material: MaterialKey, polygon: Polygon, y0: number, y1: number, options?: WallOptions): void {
    if (y1 - y0 <= 1e-4) return;
    this.loft(material, polygon, polygon, y0, y1, options);
  }

  /** Horizontal cap (roof or floor plate) over a polygon. */
  cap(material: MaterialKey, polygon: Polygon, y: number, up = true): void {
    const contour = polygon.map(([x, z]) => new Vector2(x, z));
    const triangles = ShapeUtils.triangulateShape(contour, []);
    const facing: Vec3 = up ? [0, 1, 0] : [0, -1, 0];
    for (const triangle of triangles) {
      const a = polygon[triangle[0]!]!;
      const b = polygon[triangle[1]!]!;
      const c = polygon[triangle[2]!]!;
      this.triangle(material, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], facing, [
        [a[0] / 6, a[1] / 6],
        [b[0] / 6, b[1] / 6],
        [c[0] / 6, c[1] / 6],
      ]);
    }
  }

  /** Closed prism: walls plus a top cap (bottom faces are never visible). */
  prism(material: MaterialKey, polygon: Polygon, y0: number, y1: number, roofMaterial?: MaterialKey): void {
    this.walls(material, polygon, y0, y1);
    this.cap(roofMaterial ?? material, polygon, y1);
  }

  /** Axis-aligned box in building-local space, resting on y0. */
  box(
    material: MaterialKey,
    cx: number,
    y0: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
  ): void {
    const hw = width / 2;
    const hd = depth / 2;
    const poly: Polygon = [
      [cx - hw, cz - hd],
      [cx - hw, cz + hd],
      [cx + hw, cz + hd],
      [cx + hw, cz - hd],
    ];
    this.walls(material, poly, y0, y0 + height, { facadeUv: false });
    this.cap(material, poly, y0 + height);
  }

  /** Cone or truncated cone (set `topRadius` > 0) resting on y0. */
  cone(
    material: MaterialKey,
    cx: number,
    y0: number,
    cz: number,
    radius: number,
    height: number,
    segments = 8,
    topRadius = 0.02,
  ): void {
    const ring = (r: number): Polygon =>
      Array.from({ length: segments }, (_, i) => {
        const a = -(i / segments) * Math.PI * 2;
        return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as const;
      });
    this.loft(material, ring(radius), ring(topRadius), y0, y0 + height, { facadeUv: false, smooth: true });
    if (topRadius > 0.05) this.cap(material, ring(topRadius), y0 + height);
  }

  cylinder(
    material: MaterialKey,
    cx: number,
    y0: number,
    cz: number,
    radius: number,
    height: number,
    segments = 10,
  ): void {
    this.cone(material, cx, y0, cz, radius, height, segments, radius);
  }
}

export const centroid = (polygon: Polygon): Vec2 => {
  const b = polygonBounds(polygon);
  return [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
};
