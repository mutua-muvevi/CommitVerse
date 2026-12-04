'use client';

import { Environment, Lightformer, Sky, Stars } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Fog, Vector3, type DirectionalLight } from 'three';
import type { Rect } from '../core/math';
import type { QualityPreset, TimeOfDay } from '../core/types';
import { LIGHTING_PRESETS } from './lighting-presets';

interface SceneLightingProps {
  bounds: Rect;
  timeOfDay: TimeOfDay;
  quality: QualityPreset;
  maxHeight: number;
}

/**
 * Sun, sky, fog and image-based lighting. Reflections come from a tiny
 * environment map rendered once from light-formers, so no HDR file is
 * downloaded.
 */
export const SceneLighting = ({ bounds, timeOfDay, quality, maxHeight }: SceneLightingProps) => {
  const preset = LIGHTING_PRESETS[timeOfDay];
  const sunRef = useRef<DirectionalLight>(null);
  const { scene, gl } = useThree();

  const extent = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const centre = useMemo(
    () => new Vector3((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2),
    [bounds],
  );
  const sunDirection = useMemo(() => new Vector3(...preset.sunDirection).normalize(), [preset]);
  const sunDistance = extent + maxHeight * 2;
  const sunPosition = useMemo(
    () => centre.clone().addScaledVector(sunDirection, sunDistance),
    [centre, sunDirection, sunDistance],
  );

  const shadows = quality !== 'low';
  const shadowMapSize = quality === 'high' ? 4096 : 2048;

  useLayoutEffect(() => {
    const light = sunRef.current;
    if (!light) return;
    light.target.position.copy(centre);
    light.target.updateMatrixWorld();
    const cam = light.shadow.camera;
    // Cover the island margin too, so its trees cast shadows.
    const half = extent * 0.62 + 60;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 1;
    cam.far = sunDistance * 2.2;
    cam.updateProjectionMatrix();
    light.shadow.needsUpdate = true;
  }, [centre, extent, sunDistance, sunPosition]);

  useEffect(() => {
    scene.fog = new Fog(new Color(preset.fogColor), extent, extent * 4);
    gl.toneMappingExposure = preset.exposure;
    return () => {
      scene.fog = null;
    };
  }, [scene, gl, preset, extent]);

  // Atmospheric haze follows the viewing distance, so far-away views (isometric) stay clear
  // while the horizon beyond the city still fades out.
  useFrame(({ camera }) => {
    const fog = scene.fog;
    if (!(fog instanceof Fog)) return;
    const distance = camera.position.distanceTo(centre);
    fog.near = distance * 0.8 + extent * 0.35;
    fog.far = distance + extent * 3;
  });

  return (
    <>
      {preset.sky === 'sky' ? (
        <Sky
          distance={450000}
          sunPosition={[sunDirection.x, sunDirection.y, sunDirection.z]}
          turbidity={timeOfDay === 'dusk' ? 6 : 3.5}
          rayleigh={timeOfDay === 'dusk' ? 2.6 : 1.2}
          mieCoefficient={0.004}
          mieDirectionalG={0.85}
        />
      ) : (
        <>
          <color attach="background" args={['#060a16']} />
          <Stars radius={extent * 3} depth={extent} count={4000} factor={6} saturation={0.2} fade speed={0} />
        </>
      )}

      <hemisphereLight args={[preset.hemisphereSky, preset.hemisphereGround, preset.hemisphereIntensity]} />
      <directionalLight
        ref={sunRef}
        position={sunPosition}
        color={preset.sunColor}
        intensity={preset.sunIntensity}
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-bias={-0.0012}
        shadow-normalBias={1.6}
      />

      <Environment
        key={timeOfDay}
        resolution={quality === 'high' ? 256 : 128}
        frames={1}
        environmentIntensity={preset.environmentIntensity}
      >
        {/* Bright sky dome above, horizon band, dark ground: enough for convincing glass. */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color={preset.envSky}
          position={[0, 40, 0]}
          rotation-x={Math.PI / 2}
          scale={[200, 200, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.4}
          color={preset.envHorizon}
          position={[0, 4, 0]}
          scale={[60, 60, 1]}
          rotation-x={Math.PI / 2}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color={preset.envHorizon}
          position={[0, 6, -60]}
          scale={[200, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color={preset.envHorizon}
          position={[60, 6, 0]}
          rotation-y={-Math.PI / 2}
          scale={[200, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color={preset.envSky}
          position={[-60, 10, 0]}
          rotation-y={Math.PI / 2}
          scale={[200, 20, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color={preset.envHorizon}
          position={[0, 8, 60]}
          rotation-y={Math.PI}
          scale={[200, 16, 1]}
        />
      </Environment>
    </>
  );
};
