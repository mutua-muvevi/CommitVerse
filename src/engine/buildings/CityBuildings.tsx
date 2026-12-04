'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial, Vector3, type Group, type Mesh } from 'three';
import { buildCityChunks, buildingIndexFromFace, disposeChunks, type CityChunk } from '../architecture/batch';
import { MATERIAL_KEYS } from '../architecture/geometry-builder';
import type { BuildingModel, QualityPreset } from '../core/types';
import type { BuildingMaterialSet } from '../materials/building-materials';

/** Camera distance (m) beyond which a chunk switches to its low-detail geometry. */
const LOD_DISTANCE: Record<QualityPreset, number> = { low: 0, medium: 650, high: 1500 };

interface CityBuildingsProps {
  buildings: readonly BuildingModel[];
  materials: BuildingMaterialSet;
  quality: QualityPreset;
  /** Buildings whose district is filtered out cannot be hovered or selected. */
  isInteractive: (index: number) => boolean;
  onHover: (index: number | null) => void;
  onSelect: (index: number) => void;
  onInspect: (index: number) => void;
}

/** One chunk: high and low detail render groups plus an invisible picking mesh. */
const Chunk = ({
  chunk,
  materials,
  quality,
  shadows,
}: {
  chunk: CityChunk;
  materials: BuildingMaterialSet;
  quality: QualityPreset;
  shadows: boolean;
}) => {
  const high = useRef<Group>(null);
  const low = useRef<Group>(null);
  const centre = useMemo(() => new Vector3(...chunk.centre), [chunk]);

  useFrame(({ camera, gl }) => {
    if (!high.current || !low.current) return;
    const threshold = LOD_DISTANCE[quality] + chunk.radius;
    const near = quality !== 'low' && camera.position.distanceTo(centre) < threshold;
    if (high.current.visible !== near) {
      high.current.visible = near;
      low.current.visible = !near;
      // Shadows are rendered on demand (see StaticShadows): refresh them for the new geometry.
      gl.shadowMap.needsUpdate = true;
    }
  });

  const render = (detail: 'high' | 'low') =>
    MATERIAL_KEYS.map((key) => {
      const geometry = chunk[detail][key];
      if (!geometry) return null;
      return (
        <mesh
          key={key}
          geometry={geometry}
          material={materials.materials[key]}
          castShadow={shadows && key !== 'accent'}
          receiveShadow={shadows}
          raycast={() => null}
        />
      );
    });

  return (
    <>
      <group ref={high} visible={false}>
        {quality !== 'low' && render('high')}
      </group>
      <group ref={low}>{render('low')}</group>
    </>
  );
};

/**
 * All buildings, batched per chunk and material.
 *
 * Picking uses the low-detail geometry (same massing, far fewer triangles)
 * with an invisible material, so it costs no draw calls.
 */
export const CityBuildings = ({
  buildings,
  materials,
  quality,
  isInteractive,
  onHover,
  onSelect,
  onInspect,
}: CityBuildingsProps) => {
  const chunks = useMemo(() => buildCityChunks(buildings), [buildings]);
  useEffect(() => () => disposeChunks(chunks), [chunks]);

  const pickMaterial = useMemo(() => new MeshBasicMaterial({ visible: false }), []);
  useEffect(() => () => pickMaterial.dispose(), [pickMaterial]);

  const pickGeometries = useMemo(
    () => chunks.flatMap((c) => MATERIAL_KEYS.map((k) => c.low[k]).filter((g) => g !== undefined)),
    [chunks],
  );

  const indexFromEvent = (event: ThreeEvent<PointerEvent | MouseEvent>): number | null => {
    if (event.faceIndex == null) return null;
    const index = buildingIndexFromFace((event.object as Mesh).geometry, event.faceIndex);
    return index !== null && isInteractive(index) ? index : null;
  };

  const shadows = quality !== 'low';

  return (
    <group>
      {chunks.map((chunk) => (
        <Chunk key={chunk.key} chunk={chunk} materials={materials} quality={quality} shadows={shadows} />
      ))}
      {pickGeometries.map((geometry) => (
        <mesh
          key={geometry.uuid}
          geometry={geometry}
          material={pickMaterial}
          onPointerMove={(e) => {
            e.stopPropagation();
            const index = indexFromEvent(e);
            onHover(index);
            document.body.style.cursor = index === null ? 'auto' : 'pointer';
          }}
          onPointerOut={() => {
            onHover(null);
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            // Ignore clicks that ended a camera drag.
            if (e.delta > 4) return;
            e.stopPropagation();
            const index = indexFromEvent(e);
            if (index !== null) onSelect(index);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            const index = indexFromEvent(e);
            if (index !== null) onInspect(index);
          }}
        />
      ))}
    </group>
  );
};
