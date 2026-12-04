import type { TimeOfDay } from '../core/types';

export interface LightingPreset {
  /** Direction towards the sun (or moon), normalised later. */
  sunDirection: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemisphereSky: string;
  hemisphereGround: string;
  hemisphereIntensity: number;
  fogColor: string;
  /** Multiplier for lit windows (see building-materials). */
  windowGlow: number;
  accentGlow: number;
  streetLampGlow: number;
  environmentIntensity: number;
  /** Colours of the environment light-formers used for reflections. */
  envSky: string;
  envHorizon: string;
  sky: 'sky' | 'night';
  exposure: number;
  /** Cloud cover in reflections, 0..1. */
  clouds: number;
}

export const LIGHTING_PRESETS: Record<TimeOfDay, LightingPreset> = {
  day: {
    sunDirection: [0.55, 0.78, 0.32],
    sunColor: '#fff3df',
    sunIntensity: 2.7,
    hemisphereSky: '#cfe2ff',
    hemisphereGround: '#4f5a52',
    hemisphereIntensity: 0.8,
    fogColor: '#c4d6e8',
    // No lit windows in daylight: the glass reflects the sky instead.
    windowGlow: 0,
    accentGlow: 0.6,
    streetLampGlow: 0.15,
    environmentIntensity: 1,
    envSky: '#5f9be0',
    envHorizon: '#d6e6f4',
    sky: 'sky',
    exposure: 1,
    clouds: 0.55,
  },
  dusk: {
    sunDirection: [-0.75, 0.24, 0.42],
    sunColor: '#ffad73',
    sunIntensity: 2.1,
    hemisphereSky: '#8c9ccc',
    hemisphereGround: '#3b2e2a',
    hemisphereIntensity: 0.55,
    fogColor: '#c99a85',
    windowGlow: 0.55,
    accentGlow: 1.3,
    streetLampGlow: 1.2,
    environmentIntensity: 0.7,
    envSky: '#5f6fae',
    envHorizon: '#f0a678',
    sky: 'sky',
    exposure: 1.05,
    clouds: 0.4,
  },
  night: {
    sunDirection: [0.3, 0.8, -0.5],
    sunColor: '#9fb5ff',
    sunIntensity: 0.32,
    hemisphereSky: '#22305a',
    hemisphereGround: '#0b0b12',
    hemisphereIntensity: 0.45,
    fogColor: '#0b1124',
    windowGlow: 1.1,
    accentGlow: 1.8,
    streetLampGlow: 2.2,
    environmentIntensity: 0.35,
    envSky: '#1a2547',
    envHorizon: '#2c2a3f',
    sky: 'night',
    exposure: 1.1,
    clouds: 0.1,
  },
};
