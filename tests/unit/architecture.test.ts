import { describe, expect, it } from 'vitest';
import { buildCityChunks, buildingIndexFromFace } from '@/engine/architecture/batch';
import { buildBuilding } from '@/engine/architecture/build-building';
import { GeometryBuilder, MATERIAL_KEYS } from '@/engine/architecture/geometry-builder';
import { ARCHITECTURAL_FAMILIES, type ArchitecturalFamily, type BuildingModel } from '@/engine/core/types';

const building = (family: ArchitecturalFamily, overrides: Partial<BuildingModel> = {}): BuildingModel => ({
  index: 0,
  id: `b-${family}`,
  label: family,
  districtKey: 'a',
  districtIndex: 0,
  x: 100,
  z: -50,
  width: 22,
  depth: 18,
  height: 180,
  facing: 0,
  family,
  palette: { glass: '#88aacc', facade: '#ddccbb', frame: '#333333', accent: '#ffcc00' },
  seed: 1234,
  activity: 0.8,
  complexity: 0.6,
  landmark: true,
  lot: { minX: 86.75, maxX: 113.25, minZ: -63.25, maxZ: -36.75 },
  chunkKey: '0:0',
  ...overrides,
});

const bounds = (builder: GeometryBuilder) => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const key of MATERIAL_KEYS) {
    const p = builder.buffers[key].positions;
    for (let i = 0; i < p.length; i += 3) {
      minX = Math.min(minX, p[i]!);
      maxX = Math.max(maxX, p[i]!);
      minY = Math.min(minY, p[i + 1]!);
      maxY = Math.max(maxY, p[i + 1]!);
      minZ = Math.min(minZ, p[i + 2]!);
      maxZ = Math.max(maxZ, p[i + 2]!);
    }
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
};

describe.each(ARCHITECTURAL_FAMILIES)('family %s', (family) => {
  for (const height of [24, 90, 260]) {
    it(`produces valid geometry at ${height} m`, () => {
      const b = new GeometryBuilder();
      buildBuilding(b, building(family, { height }), 'high');
      expect(b.vertexCount()).toBeGreaterThan(0);
      expect(b.vertexCount() % 3).toBe(0);
      for (const key of MATERIAL_KEYS) {
        for (const v of b.buffers[key].positions) expect(Number.isFinite(v)).toBe(true);
        for (const v of b.buffers[key].normals) expect(Number.isFinite(v)).toBe(true);
      }
    });

    it(`stays within its lot (canopy aside) and reaches its height at ${height} m`, () => {
      const model = building(family, { height });
      const b = new GeometryBuilder();
      buildBuilding(b, model, 'high');
      const box = bounds(b);
      const tolerance = 0.25;
      expect(box.minY).toBeGreaterThanOrEqual(-1e-6);
      expect(box.minX).toBeGreaterThanOrEqual(model.lot.minX - tolerance);
      expect(box.maxX).toBeLessThanOrEqual(model.lot.maxX + tolerance);
      expect(box.minZ).toBeGreaterThanOrEqual(model.lot.minZ - tolerance);
      expect(box.maxZ).toBeLessThanOrEqual(model.lot.maxZ + tolerance);
      // The main mass reaches the target height; spires and antennas may add to it.
      expect(box.maxY).toBeGreaterThanOrEqual(height - 0.5);
      expect(box.maxY).toBeLessThanOrEqual(height * 1.35 + 45);
    });
  }

  it('has more detail at high LOD than at low LOD', () => {
    const high = new GeometryBuilder();
    const low = new GeometryBuilder();
    buildBuilding(high, building(family), 'high');
    buildBuilding(low, building(family), 'low');
    expect(high.vertexCount()).toBeGreaterThan(low.vertexCount());
  });

  it('is deterministic', () => {
    const a = new GeometryBuilder();
    const b = new GeometryBuilder();
    buildBuilding(a, building(family), 'high');
    buildBuilding(b, building(family), 'high');
    expect(a.buffers.glass.positions).toEqual(b.buffers.glass.positions);
    expect(a.vertexCount()).toBe(b.vertexCount());
  });
});

describe('batching', () => {
  it('groups buildings by chunk and keeps them pickable', () => {
    const buildings = [
      building('glass-tower', { index: 0, id: 'a', chunkKey: '0:0' }),
      building('commercial', { index: 1, id: 'b', chunkKey: '0:0', x: 300 }),
      building('curved', { index: 2, id: 'c', chunkKey: '1:0', x: 600 }),
    ];
    const chunks = buildCityChunks(buildings);
    expect(chunks.map((c) => c.key)).toEqual(['0:0', '1:0']);
    expect(chunks[0]!.buildingIndices).toEqual([0, 1]);

    const glass = chunks[1]!.high.glass!;
    expect(buildingIndexFromFace(glass, 0)).toBe(2);
    const meta = chunks[0]!.high.glass!.getAttribute('aMeta');
    const indices = new Set<number>();
    for (let i = 0; i < meta.count; i += 1) indices.add(meta.getX(i));
    expect([...indices].sort()).toEqual([0, 1]);
  });
});
