import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  PlaneGeometry,
  RingGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rect } from '../core/math';
import type { CityModel } from '../core/types';

/**
 * Static ground-level geometry, merged per material: block slabs and
 * sidewalks, lawns, footpaths, ponds and fountains.
 */

export const CURB_HEIGHT = 0.25;

const colorize = (geometry: BufferGeometry, color: Color): BufferGeometry => {
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
};

const scaleUv = (geometry: BufferGeometry, su: number, sv: number): BufferGeometry => {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geometry;
};

/** Horizontal rectangle at height y, UVs repeating every `tile` metres. */
export const planeXZ = (rect: Rect, y: number, tile: number): BufferGeometry => {
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const g = new PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  g.translate((rect.minX + rect.maxX) / 2, y, (rect.minZ + rect.maxZ) / 2);
  return scaleUv(g, w / tile, d / tile);
};

const merge = (parts: BufferGeometry[]): BufferGeometry | null => {
  if (parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  merged.computeBoundingSphere();
  return merged;
};

export interface TerrainGeometry {
  /** Paved sidewalks, plazas and building lots (vertex-coloured by district). */
  paving: BufferGeometry | null;
  /** Lawns in parks and pocket parks. */
  lawn: BufferGeometry | null;
  /** Light footpaths inside parks. */
  paths: BufferGeometry | null;
  /** Pond and fountain water surfaces. */
  water: BufferGeometry | null;
  /** Pond rims and fountain basins. */
  stone: BufferGeometry | null;
}

export const buildTerrainGeometry = (city: CityModel): TerrainGeometry => {
  const paving: BufferGeometry[] = [];
  const lawn: BufferGeometry[] = [];
  const paths: BufferGeometry[] = [];
  const water: BufferGeometry[] = [];
  const stone: BufferGeometry[] = [];

  const districtColor = new Map(city.districts.map((d) => [d.key, new Color(d.color)]));
  const white = new Color('#ffffff');

  for (const block of city.blocks) {
    const { rect } = block;
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const slab = new BoxGeometry(w, CURB_HEIGHT, d);
    slab.translate((rect.minX + rect.maxX) / 2, CURB_HEIGHT / 2, (rect.minZ + rect.maxZ) / 2);
    scaleUv(slab, w / 4, d / 4);
    // A gentle district tint on the paving helps districts read from above.
    const tint = block.districtKey ? districtColor.get(block.districtKey) : undefined;
    const color = tint ? white.clone().lerp(tint, block.kind === 'buildings' ? 0.22 : 0.12) : white.clone();
    paving.push(colorize(slab.toNonIndexed(), color));
    slab.dispose();
  }

  // Flat lawn lots: days without activity, lots nobody built on.
  for (const area of city.lawns) lawn.push(planeXZ(area, CURB_HEIGHT + 0.02, 8));

  for (const park of city.parks) {
    for (const area of park.lawns) lawn.push(planeXZ(area, CURB_HEIGHT + 0.02, 8));
    for (const path of park.paths) paths.push(planeXZ(path, CURB_HEIGHT + 0.04, 4));

    if (park.pond) {
      const { x, z, radiusX, radiusZ } = park.pond;
      const surface = new CircleGeometry(1, 40);
      surface.rotateX(-Math.PI / 2);
      surface.scale(radiusX, 1, radiusZ);
      surface.translate(x, CURB_HEIGHT + 0.06, z);
      water.push(surface);
      const rim = new RingGeometry(1, 1.12, 40, 1);
      rim.rotateX(-Math.PI / 2);
      rim.scale(radiusX, 1, radiusZ);
      rim.translate(x, CURB_HEIGHT + 0.08, z);
      stone.push(rim);
    }

    if (park.fountain) {
      const { x, z, radius } = park.fountain;
      const plaza = new CircleGeometry(radius + 3, 32);
      plaza.rotateX(-Math.PI / 2);
      plaza.translate(x, CURB_HEIGHT + 0.05, z);
      paths.push(plaza);
      const basin = new CylinderGeometry(radius, radius + 0.3, 0.7, 32, 1, true);
      basin.translate(x, CURB_HEIGHT + 0.35, z);
      stone.push(basin);
      const pool = new CircleGeometry(radius, 32);
      pool.rotateX(-Math.PI / 2);
      pool.translate(x, CURB_HEIGHT + 0.55, z);
      water.push(pool);
      const column = new CylinderGeometry(0.35, 0.6, 2.4, 12);
      column.translate(x, CURB_HEIGHT + 1.2, z);
      stone.push(column);
    }
  }

  // Strip attributes not shared by all parts so they merge cleanly.
  const normalise = (parts: BufferGeometry[], keepColor: boolean) =>
    parts.map((p) => {
      const g = p.index ? p.toNonIndexed() : p;
      if (!keepColor && g.getAttribute('color')) g.deleteAttribute('color');
      return g;
    });

  return {
    paving: merge(normalise(paving, true)),
    lawn: merge(normalise(lawn, false)),
    paths: merge(normalise(paths, false)),
    water: merge(normalise(water, false)),
    stone: merge(normalise(stone, false)),
  };
};

export const disposeTerrain = (terrain: TerrainGeometry): void => {
  for (const g of Object.values(terrain)) g?.dispose();
};
