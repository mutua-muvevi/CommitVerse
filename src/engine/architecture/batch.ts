import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { BuildingModel } from '../core/types';
import { buildBuilding } from './build-building';
import { GeometryBuilder, MATERIAL_KEYS, type MaterialBuffers, type MaterialKey } from './geometry-builder';
import type { DetailLevel } from './spec';

/**
 * Batches buildings into a handful of merged geometries.
 *
 * Buildings are grouped by spatial chunk (a few blocks square) and, within a
 * chunk, by material. A whole chunk therefore costs one draw call per
 * material, while chunk-sized bounding spheres still let three.js cull what
 * is off-screen. Per-vertex metadata keeps individual buildings pickable.
 */

export type ChunkGeometry = Partial<Record<MaterialKey, BufferGeometry>>;

export interface CityChunk {
  key: string;
  buildingIndices: number[];
  high: ChunkGeometry;
  low: ChunkGeometry;
  /** Chunk centre, used for LOD distance tests. */
  centre: [number, number, number];
  radius: number;
}

export const toBufferGeometry = (buffers: MaterialBuffers): BufferGeometry | null => {
  if (buffers.positions.length === 0) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(buffers.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(buffers.normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(buffers.uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(buffers.colors, 3));
  geometry.setAttribute('aMeta', new Float32BufferAttribute(buffers.meta, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
};

const buildGroup = (buildings: readonly BuildingModel[], detail: DetailLevel): ChunkGeometry => {
  const builder = new GeometryBuilder();
  for (const building of buildings) buildBuilding(builder, building, detail);
  const result: ChunkGeometry = {};
  for (const key of MATERIAL_KEYS) {
    const geometry = toBufferGeometry(builder.buffers[key]);
    if (geometry) result[key] = geometry;
  }
  return result;
};

export const buildCityChunks = (buildings: readonly BuildingModel[]): CityChunk[] => {
  const groups = new Map<string, BuildingModel[]>();
  for (const building of buildings) {
    const list = groups.get(building.chunkKey) ?? [];
    list.push(building);
    groups.set(building.chunkKey, list);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, members]) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let maxY = 0;
      for (const m of members) {
        minX = Math.min(minX, m.lot.minX);
        maxX = Math.max(maxX, m.lot.maxX);
        minZ = Math.min(minZ, m.lot.minZ);
        maxZ = Math.max(maxZ, m.lot.maxZ);
        maxY = Math.max(maxY, m.height);
      }
      const centre: [number, number, number] = [(minX + maxX) / 2, maxY / 2, (minZ + maxZ) / 2];
      const radius = Math.hypot(maxX - minX, maxY, maxZ - minZ) / 2;
      return {
        key,
        buildingIndices: members.map((m) => m.index),
        high: buildGroup(members, 'high'),
        low: buildGroup(members, 'low'),
        centre,
        radius,
      };
    });
};

export const disposeChunks = (chunks: readonly CityChunk[]): void => {
  for (const chunk of chunks) {
    for (const g of Object.values(chunk.high)) g?.dispose();
    for (const g of Object.values(chunk.low)) g?.dispose();
  }
};

/** Reads the building index stored on the vertex of a picked triangle. */
export const buildingIndexFromFace = (geometry: BufferGeometry, faceIndex: number): number | null => {
  const meta = geometry.getAttribute('aMeta');
  if (!meta) return null;
  const vertex = faceIndex * 3; // non-indexed geometry: three vertices per face
  if (vertex >= meta.count) return null;
  return Math.round(meta.getX(vertex));
};
