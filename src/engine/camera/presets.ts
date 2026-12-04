import type { BuildingModel, CityModel } from '../core/types';

export const CAMERA_PRESETS = ['aerial', 'isometric', 'street', 'inspect'] as const;
export type CameraPreset = (typeof CAMERA_PRESETS)[number];

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  /** Vertical field of view in degrees. */
  fov: number;
}

export interface CameraCommand {
  preset: CameraPreset;
  /** Building to inspect (required for `inspect`). */
  buildingIndex?: number;
  /** Changes on every request, so repeating a preset re-applies it. */
  nonce: number;
}

const cityFrame = (city: CityModel) => {
  const { bounds } = city;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const radius = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2;
  return { cx, cz, radius: Math.max(radius, 80) };
};

/**
 * Portrait screens (phones) see less of the city sideways, so overview poses
 * pull back further from their target. 1 for landscape screens.
 */
export const portraitFactor = (aspect: number): number => (aspect >= 1 ? 1 : Math.pow(1 / aspect, 0.85));

/** Moves a pose's camera along its viewing direction, away from the target. */
const pullBack = (pose: CameraPose, factor: number): CameraPose => {
  if (factor === 1) return pose;
  const [px, py, pz] = pose.position;
  const [tx, ty, tz] = pose.target;
  return {
    ...pose,
    position: [tx + (px - tx) * factor, ty + (py - ty) * factor, tz + (pz - tz) * factor],
  };
};

/** True isometric angles: 45° azimuth, ~35.26° elevation. */
const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const ISO_FOV = 16;

export const aerialPose = (city: CityModel, aspect = 16 / 9): CameraPose => {
  if (aspect < 1) return pullBack(aerialPose(city), portraitFactor(aspect));
  const { cx, cz, radius } = cityFrame(city);
  const h = city.maxBuildingHeight;
  const halfWidth = (city.bounds.maxX - city.bounds.minX) / 2;
  const halfDepth = (city.bounds.maxZ - city.bounds.minZ) / 2;
  if (halfWidth > halfDepth * 1.6) {
    // Long, street-like cities (a daily timeline): look along the front, slightly from the side.
    return {
      position: [cx + halfWidth * 0.2, halfWidth * 0.6 + h * 1.2, cz + halfDepth + halfWidth * 1.05],
      target: [cx, h * 0.12, cz],
      fov: 45,
    };
  }
  return {
    position: [cx + radius * 0.85, radius * 0.95 + h * 1.1, cz + radius * 1.45],
    target: [cx, h * 0.18, cz],
    fov: 45,
  };
};

/**
 * Isometric-style view: a long telephoto lens from the isometric angles. The
 * projection stays perspective (so navigation keeps working) but is close
 * enough to parallel to read as isometric.
 */
export const isometricPose = (city: CityModel): CameraPose => {
  const { cx, cz, radius } = cityFrame(city);
  const halfFov = (ISO_FOV * Math.PI) / 360;
  const distance = ((radius + city.maxBuildingHeight * 0.3) / Math.tan(halfFov)) * 0.95;
  const horizontal = Math.cos(ISO_ELEVATION) * distance;
  return {
    position: [
      cx + horizontal * Math.SQRT1_2,
      Math.sin(ISO_ELEVATION) * distance,
      cz + horizontal * Math.SQRT1_2,
    ],
    target: [cx, city.maxBuildingHeight * 0.1, cz],
    fov: ISO_FOV,
  };
};

const tallestBuilding = (city: CityModel): BuildingModel | undefined =>
  city.buildings.reduce<BuildingModel | undefined>(
    (best, b) => (!best || b.height > best.height ? b : best),
    undefined,
  );

/** Eye level at the intersection nearest the tallest tower, looking up at it. */
export const streetPose = (city: CityModel): CameraPose => {
  const tower = tallestBuilding(city);
  const { cx, cz } = cityFrame(city);
  const focus = tower ? { x: tower.x, z: tower.z } : { x: cx, z: cz };
  const crossing = city.intersections.reduce(
    (best, x) => {
      const d = Math.hypot(x.x - focus.x, x.z - focus.z);
      return d < best.d ? { x: x.x, z: x.z, d } : best;
    },
    { x: cx, z: cz, d: Infinity },
  );
  const height = tower?.height ?? 40;
  return {
    position: [crossing.x, 1.7, crossing.z],
    target: [focus.x, Math.min(height * 0.45, 90), focus.z],
    fov: 62,
  };
};

export const inspectPose = (
  building: BuildingModel,
  from: [number, number, number] = [0.8, 0.5, 1],
): CameraPose => {
  const target: [number, number, number] = [building.x, building.height * 0.45, building.z];
  const distance = Math.max(building.height * 1.15, Math.max(building.width, building.depth) * 3.5, 55);
  const len = Math.hypot(from[0], from[2]) || 1;
  // Keep the current compass direction but use a pleasant elevation.
  const dx = from[0] / len;
  const dz = from[2] / len;
  const elevation = 0.42;
  return {
    position: [
      target[0] + dx * Math.cos(elevation) * distance,
      target[1] + Math.sin(elevation) * distance,
      target[2] + dz * Math.cos(elevation) * distance,
    ],
    target,
    fov: 45,
  };
};

export const poseFor = (
  command: CameraCommand,
  city: CityModel,
  from?: [number, number, number],
  aspect = 16 / 9,
): CameraPose | null => {
  switch (command.preset) {
    case 'aerial':
      return pullBack(aerialPose(city), portraitFactor(aspect));
    case 'isometric':
      return pullBack(isometricPose(city), portraitFactor(aspect));
    case 'street':
      return streetPose(city);
    case 'inspect': {
      const building =
        command.buildingIndex === undefined ? undefined : city.buildings[command.buildingIndex];
      return building ? inspectPose(building, from) : null;
    }
  }
};
