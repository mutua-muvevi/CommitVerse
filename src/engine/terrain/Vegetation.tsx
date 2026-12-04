'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshStandardMaterial,
  Object3D,
  type InstancedMesh,
} from 'three';
import type { QualityPreset, TreeInstance } from '../core/types';
import { CURB_HEIGHT } from './terrain-geometry';

const DECIDUOUS = ['#4f7f3a', '#5d8c3f', '#6b9645', '#46733a', '#7a9a48', '#8a8f3c'];
const CONIFER = ['#2f5a36', '#36633b', '#2b4f33', '#3f6b40'];

/** Keeps a deterministic subset of trees for lower quality presets. */
const thin = (trees: readonly TreeInstance[], quality: QualityPreset): TreeInstance[] => {
  if (quality === 'high') return [...trees];
  const keep = quality === 'medium' ? 0.75 : 0.4;
  return trees.filter((t) => t.tint < keep || t.scale > 1.25);
};

/**
 * Trees as three instanced meshes (trunks, broadleaf crowns, conifer crowns).
 * Thousands of trees cost three draw calls.
 */
export const Vegetation = ({
  trees,
  quality,
}: {
  trees: readonly TreeInstance[];
  quality: QualityPreset;
}) => {
  const visible = useMemo(() => thin(trees, quality), [trees, quality]);
  const deciduous = useMemo(() => visible.filter((t) => t.kind === 'deciduous'), [visible]);
  const conifers = useMemo(() => visible.filter((t) => t.kind === 'conifer'), [visible]);

  const trunkRef = useRef<InstancedMesh>(null);
  const crownRef = useRef<InstancedMesh>(null);
  const coniferRef = useRef<InstancedMesh>(null);

  const geometry = useMemo(() => {
    const trunk = new CylinderGeometry(0.18, 0.28, 3, 5);
    trunk.translate(0, 1.5, 0);
    const crown = new IcosahedronGeometry(2.4, quality === 'low' ? 0 : 1);
    crown.scale(1, 0.92, 1);
    crown.translate(0, 4.6, 0);
    const conifer = new ConeGeometry(1.9, 6.5, quality === 'low' ? 5 : 8);
    conifer.translate(0, 5.6, 0);
    return { trunk, crown, conifer };
  }, [quality]);

  const materials = useMemo(
    () => ({
      trunk: new MeshStandardMaterial({ color: '#5a4636', roughness: 1 }),
      crown: new MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
      conifer: new MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
    }),
    [],
  );

  useEffect(
    () => () => {
      Object.values(geometry).forEach((g) => g.dispose());
    },
    [geometry],
  );
  useEffect(
    () => () => {
      Object.values(materials).forEach((m) => m.dispose());
    },
    [materials],
  );

  useLayoutEffect(() => {
    const dummy = new Object3D();
    const color = new Color();
    const place = (t: TreeInstance) => {
      dummy.position.set(t.x, CURB_HEIGHT, t.z);
      dummy.rotation.set(0, t.tint * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
    };
    visible.forEach((t, i) => {
      place(t);
      trunkRef.current?.setMatrixAt(i, dummy.matrix);
    });
    deciduous.forEach((t, i) => {
      place(t);
      crownRef.current?.setMatrixAt(i, dummy.matrix);
      crownRef.current?.setColorAt(i, color.set(DECIDUOUS[Math.floor(t.tint * DECIDUOUS.length)]!));
    });
    conifers.forEach((t, i) => {
      place(t);
      coniferRef.current?.setMatrixAt(i, dummy.matrix);
      coniferRef.current?.setColorAt(i, color.set(CONIFER[Math.floor(t.tint * CONIFER.length)]!));
    });
    for (const mesh of [trunkRef.current, crownRef.current, coniferRef.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [visible, deciduous, conifers]);

  const shadows = quality === 'high';
  return (
    <group>
      {visible.length > 0 && (
        <instancedMesh
          key={`trunks-${visible.length}`}
          ref={trunkRef}
          args={[geometry.trunk, materials.trunk, visible.length]}
          castShadow={shadows}
          raycast={() => null}
        />
      )}
      {deciduous.length > 0 && (
        <instancedMesh
          key={`crowns-${deciduous.length}`}
          ref={crownRef}
          args={[geometry.crown, materials.crown, deciduous.length]}
          castShadow={shadows}
          receiveShadow={shadows}
          raycast={() => null}
        />
      )}
      {conifers.length > 0 && (
        <instancedMesh
          key={`conifers-${conifers.length}`}
          ref={coniferRef}
          args={[geometry.conifer, materials.conifer, conifers.length]}
          castShadow={shadows}
          receiveShadow={shadows}
          raycast={() => null}
        />
      )}
    </group>
  );
};
