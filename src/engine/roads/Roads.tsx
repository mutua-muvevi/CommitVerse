'use client';

import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityModel, QualityPreset } from '../core/types';
import { createIntersectionTexture, createRoadTexture } from '../materials/textures';

const ROAD_Y = 0.03;
const INTERSECTION_Y = 0.035;

/** Road surface tiles: U runs along the road (one repeat per 16 m), V across it. */
const buildRoadGeometry = (
  city: CityModel,
): { roads: BufferGeometry | null; intersections: BufferGeometry | null } => {
  const roadParts = city.roads.map((road) => {
    const g = new PlaneGeometry(road.length, road.width);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (road.length / 16));
    g.rotateX(-Math.PI / 2);
    if (road.axis === 'z') g.rotateY(Math.PI / 2);
    g.translate(road.x, ROAD_Y, road.z);
    return g;
  });
  const crossingParts = city.intersections.map((x) => {
    const g = new PlaneGeometry(x.size, x.size);
    g.rotateX(-Math.PI / 2);
    g.translate(x.x, INTERSECTION_Y, x.z);
    return g;
  });
  const merge = (parts: BufferGeometry[]) => {
    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    merged?.computeBoundingSphere();
    return merged;
  };
  return { roads: merge(roadParts), intersections: merge(crossingParts) };
};

export const Roads = ({ city, quality }: { city: CityModel; quality: QualityPreset }) => {
  const geometry = useMemo(() => buildRoadGeometry(city), [city]);
  useEffect(
    () => () => {
      geometry.roads?.dispose();
      geometry.intersections?.dispose();
    },
    [geometry],
  );

  const materials = useMemo(() => {
    const anisotropy = quality === 'high' ? 16 : quality === 'medium' ? 8 : 2;
    const road = createRoadTexture(anisotropy);
    const crossing = createIntersectionTexture(anisotropy);
    return {
      road: new MeshStandardMaterial({ map: road, roughness: 0.88, metalness: 0 }),
      crossing: new MeshStandardMaterial({ map: crossing, roughness: 0.88, metalness: 0 }),
      textures: [road, crossing],
    };
  }, [quality]);
  useEffect(
    () => () => {
      materials.road.dispose();
      materials.crossing.dispose();
      for (const t of materials.textures) t.dispose();
    },
    [materials],
  );

  const receive = quality !== 'low';
  return (
    <group>
      {geometry.roads && <mesh geometry={geometry.roads} material={materials.road} receiveShadow={receive} />}
      {geometry.intersections && (
        <mesh geometry={geometry.intersections} material={materials.crossing} receiveShadow={receive} />
      )}
    </group>
  );
};
