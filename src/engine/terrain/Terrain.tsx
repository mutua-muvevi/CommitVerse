'use client';

import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import type { CityModel, QualityPreset } from '../core/types';
import { createGrassTexture, createPavingTexture } from '../materials/textures';
import { buildTerrainGeometry, disposeTerrain } from './terrain-geometry';

interface TerrainProps {
  city: CityModel;
  quality: QualityPreset;
}

/** Island ground, surrounding water, sidewalks, parks, ponds and fountains. */
export const Terrain = ({ city, quality }: TerrainProps) => {
  const geometry = useMemo(() => buildTerrainGeometry(city), [city]);
  useEffect(() => () => disposeTerrain(geometry), [geometry]);

  const materials = useMemo(() => {
    const anisotropy = quality === 'high' ? 8 : quality === 'medium' ? 4 : 1;
    const paving = createPavingTexture(anisotropy);
    const grass = createGrassTexture(anisotropy);
    return {
      paving: new MeshStandardMaterial({ map: paving, vertexColors: true, roughness: 0.92 }),
      lawn: new MeshStandardMaterial({ map: grass, roughness: 1 }),
      paths: new MeshStandardMaterial({ color: '#d8cfbd', roughness: 0.95 }),
      water: new MeshStandardMaterial({
        color: '#1f4f6e',
        roughness: 0.06,
        metalness: 0.35,
        envMapIntensity: 1.6,
      }),
      stone: new MeshStandardMaterial({ color: '#b9b3a8', roughness: 0.8 }),
      ground: new MeshStandardMaterial({ color: '#4f6b3c', roughness: 1 }),
      sea: new MeshStandardMaterial({
        color: '#16384f',
        roughness: 0.12,
        metalness: 0.3,
        envMapIntensity: 1.2,
      }),
      embankment: new MeshStandardMaterial({ color: '#8a8478', roughness: 0.9 }),
      textures: [paving, grass],
    };
  }, [quality]);

  useEffect(
    () => () => {
      for (const [key, value] of Object.entries(materials)) {
        if (key === 'textures') continue;
        (value as MeshStandardMaterial).dispose();
      }
      for (const t of materials.textures) t.dispose();
    },
    [materials],
  );

  const { bounds } = city;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  // A green margin around the street grid, then the island edge and water.
  const margin = 70;
  const islandW = width + margin * 2;
  const islandD = depth + margin * 2;
  const receive = quality !== 'low';

  return (
    <group>
      <mesh position={[cx, -0.6, cz]} rotation-x={-Math.PI / 2} receiveShadow={receive}>
        <planeGeometry args={[Math.max(islandW, islandD) * 12, Math.max(islandW, islandD) * 12]} />
        <primitive object={materials.sea} attach="material" />
      </mesh>
      <mesh position={[cx, -1.6, cz]}>
        <boxGeometry args={[islandW + 4, 3, islandD + 4]} />
        <primitive object={materials.embankment} attach="material" />
      </mesh>
      <mesh position={[cx, 0, cz]} rotation-x={-Math.PI / 2} receiveShadow={receive}>
        <planeGeometry args={[islandW, islandD]} />
        <primitive object={materials.ground} attach="material" />
      </mesh>

      {geometry.paving && (
        <mesh geometry={geometry.paving} material={materials.paving} receiveShadow={receive} />
      )}
      {geometry.lawn && <mesh geometry={geometry.lawn} material={materials.lawn} receiveShadow={receive} />}
      {geometry.paths && (
        <mesh geometry={geometry.paths} material={materials.paths} receiveShadow={receive} />
      )}
      {geometry.water && <mesh geometry={geometry.water} material={materials.water} />}
      {geometry.stone && (
        <mesh geometry={geometry.stone} material={materials.stone} receiveShadow={receive} />
      )}
    </group>
  );
};
