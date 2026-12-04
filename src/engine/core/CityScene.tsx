'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { CityBuildings } from '../buildings/CityBuildings';
import { CameraRig } from '../camera/CameraRig';
import type { CameraCommand } from '../camera/presets';
import { CityLabels, HoverLabel } from '../districts/DistrictLabels';
import { LIGHTING_PRESETS } from '../lighting/lighting-presets';
import { SceneLighting } from '../lighting/SceneLighting';
import { createBuildingMaterials, type BuildingMaterialSet } from '../materials/building-materials';
import { Roads } from '../roads/Roads';
import { StreetLights } from '../roads/StreetLights';
import { Terrain } from '../terrain/Terrain';
import { Vegetation } from '../terrain/Vegetation';
import type { CityModel, QualityPreset, TimeOfDay } from './types';

export interface CitySceneProps {
  city: CityModel;
  quality: QualityPreset;
  timeOfDay: TimeOfDay;
  selectedIndex: number | null;
  hoveredIndex: number | null;
  hiddenDistricts: ReadonlySet<string>;
  showLabels: boolean;
  cameraCommand: CameraCommand | null;
  onHover: (index: number | null) => void;
  onSelect: (index: number | null) => void;
  onInspect: (index: number) => void;
  /** Called when the frame rate stays poor even at the lowest resolution. */
  onPerformanceFallback?: () => void;
}

/**
 * The sun never moves, so the shadow map is rendered once and only refreshed
 * when the scene changes (new city, preset, time of day, or an LOD switch),
 * instead of every frame. On modest GPUs this is the single biggest saving.
 */
const StaticShadows = ({ deps }: { deps: readonly unknown[] }) => {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    // Refresh once more after textures and instanced meshes have settled.
    const id = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, ...deps]);
  return null;
};

/** Pushes selection, hover, filter and time-of-day state into the shared shader uniforms. */
const UniformSync = ({
  materials,
  city,
  selectedIndex,
  hoveredIndex,
  hiddenDistricts,
  timeOfDay,
}: {
  materials: BuildingMaterialSet;
  city: CityModel;
  selectedIndex: number | null;
  hoveredIndex: number | null;
  hiddenDistricts: ReadonlySet<string>;
  timeOfDay: TimeOfDay;
}) => {
  useEffect(() => {
    const u = materials.uniforms;
    u.uSelected.value = selectedIndex ?? -1;
    u.uHovered.value = hoveredIndex ?? -1;
    let mask = 0;
    for (const d of city.districts) if (hiddenDistricts.has(d.key)) mask |= 1 << d.index;
    u.uHiddenMask.value = mask;
    u.uWindowGlow.value = LIGHTING_PRESETS[timeOfDay].windowGlow;
    u.uAccentGlow.value = LIGHTING_PRESETS[timeOfDay].accentGlow;
  }, [materials, city, selectedIndex, hoveredIndex, hiddenDistricts, timeOfDay]);

  useFrame(({ clock }) => {
    materials.uniforms.uTime.value = clock.elapsedTime;
  });
  return null;
};

const SceneContents = (props: CitySceneProps) => {
  const { city, quality, timeOfDay, hiddenDistricts, onHover, onSelect, onInspect } = props;
  const materials = useMemo(() => createBuildingMaterials(quality), [quality]);
  useEffect(() => () => materials.dispose(), [materials]);

  const districtByBuilding = useMemo(() => city.buildings.map((b) => b.districtKey), [city]);
  const isInteractive = (index: number) => {
    const key = districtByBuilding[index];
    return key !== undefined && !hiddenDistricts.has(key);
  };

  const hovered = props.hoveredIndex === null ? null : (city.buildings[props.hoveredIndex] ?? null);

  return (
    <>
      <SceneLighting
        bounds={city.bounds}
        timeOfDay={timeOfDay}
        quality={quality}
        maxHeight={city.maxBuildingHeight}
      />
      <UniformSync
        materials={materials}
        city={city}
        selectedIndex={props.selectedIndex}
        hoveredIndex={props.hoveredIndex}
        hiddenDistricts={hiddenDistricts}
        timeOfDay={timeOfDay}
      />
      <StaticShadows deps={[city, quality, timeOfDay]} />
      <Terrain city={city} quality={quality} />
      <Roads city={city} quality={quality} />
      <StreetLights lights={city.streetLights} glow={LIGHTING_PRESETS[timeOfDay].streetLampGlow} />
      <Vegetation trees={city.trees} quality={quality} />
      <CityBuildings
        buildings={city.buildings}
        materials={materials}
        quality={quality}
        isInteractive={isInteractive}
        onHover={onHover}
        onSelect={(i) => onSelect(i)}
        onInspect={onInspect}
      />
      {props.showLabels && <CityLabels labels={city.labels} hidden={hiddenDistricts} />}
      <HoverLabel building={hovered} />
      <CameraRig city={city} command={props.cameraCommand} />
    </>
  );
};

const DPR_RANGE: Record<QualityPreset, [number, number]> = {
  low: [0.75, 1],
  medium: [1, 1.5],
  high: [1, 2],
};

/**
 * The CommitVerse 3D city. Takes a fully generated `CityModel`; knows nothing
 * about where the data came from.
 */
export const CityScene = (props: CitySceneProps) => {
  const [min, max] = DPR_RANGE[props.quality];
  const [dpr, setDpr] = useState(max);
  const dprRef = useRef(dpr);
  useEffect(() => {
    dprRef.current = dpr;
  }, [dpr]);
  // Reset the resolution whenever the user picks a different preset.
  const [presetSeen, setPresetSeen] = useState(props.quality);
  if (presetSeen !== props.quality) {
    setPresetSeen(props.quality);
    setDpr(max);
  }

  // Antialiasing can only be chosen when the WebGL context is created. Recreating the
  // context to toggle it is fragile on some drivers, so it is fixed from the first preset.
  const [antialias] = useState(props.quality !== 'low');
  // Weak GPUs can lose the WebGL context (for example out of video memory on the high preset).
  // When that happens the canvas is recreated and the app is asked to step quality down.
  const [contextGeneration, setContextGeneration] = useState(0);

  return (
    <Canvas
      key={contextGeneration}
      shadows={props.quality === 'low' ? false : 'percentage'}
      dpr={dpr}
      camera={{ fov: 45, near: 0.5, far: 40000, position: [600, 500, 900] }}
      gl={{ antialias, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.domElement.addEventListener(
          'webglcontextlost',
          (event) => {
            event.preventDefault();
            props.onPerformanceFallback?.();
            window.setTimeout(() => setContextGeneration((g) => g + 1), 250);
          },
          { once: true },
        );
      }}
      onPointerMissed={() => props.onSelect(null)}
    >
      {/* Dynamic quality: lower the resolution when the frame rate drops, raise it when it recovers. */}
      <PerformanceMonitor
        onDecline={() => {
          // Already at the lowest resolution and still too slow: ask for a cheaper preset.
          if (dprRef.current <= min) props.onPerformanceFallback?.();
          else setDpr(Math.max(min, Math.round((dprRef.current - 0.25) * 100) / 100));
        }}
        onIncline={() => setDpr(Math.min(max, Math.round((dprRef.current + 0.25) * 100) / 100))}
        flipflops={6}
        onFallback={() => props.onPerformanceFallback?.()}
      />
      <SceneContents {...props} />
    </Canvas>
  );
};

export default CityScene;
