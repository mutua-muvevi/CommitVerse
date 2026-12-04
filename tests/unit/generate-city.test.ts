import { describe, expect, it } from 'vitest';
import { rectContains, rectFromCenter, rectsOverlap, type Rect } from '@/engine/core/math';
import type { BuildingModel, CityInput } from '@/engine/core/types';
import { generateCity } from '@/engine/generation/generate-city';

const district = (key: string) => ({ key, label: key, color: '#ffffff' });

const makeInput = (count: number, seed = 'test'): CityInput => ({
  seed,
  districts: [district('a'), district('b'), district('c')],
  entities: Array.from({ length: count }, (_, i) => ({
    id: `e${i}`,
    label: `Entity ${i}`,
    districtKey: ['a', 'b', 'c'][i % 3]!,
    magnitude: Math.round(Math.exp((i % 17) / 2)),
    scale: 100 + i * 37,
    activity: (i % 5) / 4,
    complexity: (i % 7) / 6,
  })),
});

/** World-space footprint of a building, including its rotation. */
const footprintRect = (b: BuildingModel): Rect => {
  const rotated = b.facing % 2 === 1;
  return rectFromCenter(b.x, b.z, rotated ? b.depth : b.width, rotated ? b.width : b.depth);
};

const roadRect = (road: { x: number; z: number; length: number; width: number; axis: 'x' | 'z' }): Rect =>
  road.axis === 'x'
    ? rectFromCenter(road.x, road.z, road.length, road.width)
    : rectFromCenter(road.x, road.z, road.width, road.length);

describe('generateCity', () => {
  it('is deterministic for the same input', () => {
    const a = generateCity(makeInput(40));
    const b = generateCity(makeInput(40));
    expect(a).toEqual(b);
  });

  it('changes with the seed', () => {
    const a = generateCity(makeInput(40, 'one'));
    const b = generateCity(makeInput(40, 'two'));
    expect(a.buildings.map((x) => x.family)).not.toEqual(b.buildings.map((x) => x.family));
  });

  it('places one building per entity with non-zero activity', () => {
    const city = generateCity(makeInput(50));
    expect(city.buildings).toHaveLength(50);
    expect(new Set(city.buildings.map((b) => b.id)).size).toBe(50);
    expect(city.buildings.map((b) => b.index).sort((x, y) => x - y)).toEqual(
      Array.from({ length: 50 }, (_, i) => i),
    );
  });

  it('never overlaps buildings with each other', () => {
    const city = generateCity(makeInput(80));
    const rects = city.buildings.map(footprintRect);
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
      }
    }
  });

  it('keeps every footprint inside its lot and its block, off the roads', () => {
    const city = generateCity(makeInput(80));
    const roads = city.roads.map(roadRect);
    const intersections = city.intersections.map((x) => rectFromCenter(x.x, x.z, x.size, x.size));
    for (const b of city.buildings) {
      const fp = footprintRect(b);
      expect(rectContains(b.lot, fp)).toBe(true);
      for (const road of [...roads, ...intersections]) expect(rectsOverlap(fp, road)).toBe(false);
    }
  });

  it('keeps heights bounded', () => {
    const city = generateCity(makeInput(60));
    for (const b of city.buildings) {
      expect(b.height).toBeGreaterThanOrEqual(14);
      expect(b.height).toBeLessThanOrEqual(260);
    }
  });

  it('turns zero-magnitude entities into flat ground when zeroIsFlat', () => {
    const input = makeInput(12);
    const entities = input.entities.map((e, i) => (i < 3 ? { ...e, magnitude: 0 } : e));
    const city = generateCity({ ...input, entities, heightScale: { zeroIsFlat: true } });
    expect(city.flatEntityIds).toEqual(['e0', 'e1', 'e2']);
    expect(city.buildings.find((b) => b.id === 'e0')).toBeUndefined();
    expect(city.buildings).toHaveLength(9);
  });

  it('groups buildings inside their district rectangles', () => {
    const city = generateCity(makeInput(45));
    for (const b of city.buildings) {
      const d = city.districts.find((x) => x.key === b.districtKey)!;
      expect(rectContains(d.rect, b.lot)).toBe(true);
    }
  });

  it('creates parks, trees and street lights', () => {
    const city = generateCity(makeInput(60));
    expect(city.parks.length).toBeGreaterThan(0);
    expect(city.trees.length).toBeGreaterThan(50);
    expect(city.streetLights.length).toBeGreaterThan(20);
  });

  it('rejects entities in unknown districts', () => {
    const input = makeInput(3);
    expect(() =>
      generateCity({ ...input, entities: [{ ...input.entities[0]!, districtKey: 'nope' }] }),
    ).toThrow(/unknown district/);
  });

  it('handles an empty city', () => {
    const city = generateCity({ seed: 'empty', districts: [district('a')], entities: [] });
    expect(city.buildings).toHaveLength(0);
  });
});
