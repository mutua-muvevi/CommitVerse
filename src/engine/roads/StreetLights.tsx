'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  type InstancedMesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StreetLightInstance } from '../core/types';

const POLE_HEIGHT = 7.5;
const ARM_LENGTH = 2.2;

/**
 * Street lamps as two instanced meshes (poles and glowing heads): hundreds of
 * lamps cost two draw calls. The lamp arm leans over the road (+Z locally).
 */
export const StreetLights = ({ lights, glow }: { lights: readonly StreetLightInstance[]; glow: number }) => {
  const poles = useRef<InstancedMesh>(null);
  const heads = useRef<InstancedMesh>(null);

  const geometry = useMemo(() => {
    const pole = new CylinderGeometry(0.09, 0.14, POLE_HEIGHT, 6);
    pole.translate(0, POLE_HEIGHT / 2, 0);
    const arm = new BoxGeometry(0.1, 0.1, ARM_LENGTH);
    arm.translate(0, POLE_HEIGHT - 0.1, ARM_LENGTH / 2);
    const merged = mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed()], false)!;
    pole.dispose();
    arm.dispose();
    const head = new BoxGeometry(0.5, 0.16, 0.9);
    head.translate(0, POLE_HEIGHT - 0.25, ARM_LENGTH - 0.2);
    return { pole: merged, head };
  }, []);

  const materials = useMemo(
    () => ({
      pole: new MeshStandardMaterial({ color: '#2d3136', roughness: 0.5, metalness: 0.7 }),
      head: new MeshBasicMaterial({ color: new Color('#ffd9a0'), toneMapped: false }),
    }),
    [],
  );

  useEffect(
    () => () => {
      geometry.pole.dispose();
      geometry.head.dispose();
      materials.pole.dispose();
      materials.head.dispose();
    },
    [geometry, materials],
  );

  useLayoutEffect(() => {
    const dummy = new Object3D();
    lights.forEach((light, i) => {
      dummy.position.set(light.x, 0.25, light.z);
      dummy.rotation.set(0, light.rotation, 0);
      dummy.updateMatrix();
      poles.current?.setMatrixAt(i, dummy.matrix);
      heads.current?.setMatrixAt(i, dummy.matrix);
    });
    if (poles.current) {
      poles.current.instanceMatrix.needsUpdate = true;
      poles.current.computeBoundingSphere();
    }
    if (heads.current) {
      heads.current.instanceMatrix.needsUpdate = true;
      heads.current.computeBoundingSphere();
    }
  }, [lights]);

  useEffect(() => {
    // Dim grey-yellow by day, bright warm glow at night.
    materials.head.color.set('#ffd9a0').multiplyScalar(Math.max(0.35, glow));
  }, [glow, materials]);

  if (lights.length === 0) return null;
  return (
    <group>
      <instancedMesh
        ref={poles}
        args={[geometry.pole, materials.pole, lights.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      />
      <instancedMesh ref={heads} args={[geometry.head, materials.head, lights.length]} raycast={() => null} />
    </group>
  );
};
