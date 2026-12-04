import type { Rng } from '../core/random';
import type { ArchitecturalFamily, BuildingPalette } from '../core/types';

/**
 * Chooses an architectural family and palette for a building.
 *
 * Height decides which families are structurally plausible (nobody builds a
 * 300 m residential slab with balconies all the way up, and a 20 m twisting
 * tower looks silly). Inside that set, the data layer's preferences are
 * weighted up so that, for example, one technology district has a recognisable
 * architectural character without every building looking identical.
 */

export type HeightClass = 'low' | 'mid' | 'tall';

export const heightClassOf = (height: number): HeightClass => {
  if (height < 48) return 'low';
  if (height < 140) return 'mid';
  return 'tall';
};

const FAMILIES_BY_CLASS: Record<HeightClass, readonly ArchitecturalFamily[]> = {
  low: ['commercial', 'residential', 'podium-tower', 'glass-tower'],
  mid: ['glass-tower', 'commercial', 'residential', 'curved', 'stepped', 'podium-tower', 'tapered'],
  tall: ['glass-tower', 'tapered', 'twisting', 'stepped', 'curved', 'podium-tower'],
};

const LANDMARK_FAMILIES: readonly ArchitecturalFamily[] = ['twisting', 'tapered', 'stepped', 'curved'];

export const allowedFamilies = (height: number): readonly ArchitecturalFamily[] =>
  FAMILIES_BY_CLASS[heightClassOf(height)];

export const chooseFamily = (
  rng: Rng,
  height: number,
  landmark: boolean,
  preferred: readonly ArchitecturalFamily[] = [],
): ArchitecturalFamily => {
  const allowed = allowedFamilies(height);
  const weights = allowed.map((family) => {
    let weight = 1;
    if (preferred.includes(family)) weight += 2.5;
    if (landmark && LANDMARK_FAMILIES.includes(family)) weight += 3;
    return weight;
  });
  return rng.weighted(allowed, weights);
};

const GLASS_TINTS = ['#86aacb', '#74b4bb', '#aab9c7', '#5f7fa3', '#b49c80', '#8fa79a', '#9aa3b5'];
const MASONRY_TINTS = ['#dcd5c6', '#bdb8ae', '#cfae8f', '#a3654f', '#ebe7df', '#8f9398', '#c7c0b0'];
const FRAME_TINTS = ['#2a2e35', '#3c424b', '#cfd2d6', '#6f6153', '#1f2328'];

export const choosePalette = (rng: Rng, districtColor: string): BuildingPalette => ({
  glass: rng.pick(GLASS_TINTS),
  facade: rng.pick(MASONRY_TINTS),
  frame: rng.pick(FRAME_TINTS),
  // Crown lighting carries the district colour, so districts read at night.
  accent: districtColor,
});
