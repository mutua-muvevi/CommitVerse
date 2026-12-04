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
const GLASS_FAMILIES: readonly ArchitecturalFamily[] = [
  'glass-tower',
  'tapered',
  'twisting',
  'curved',
  'podium-tower',
];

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
    // Glass families dominate skylines, as in Shanghai, Chengdu or Hong Kong.
    let weight = GLASS_FAMILIES.includes(family) ? 2 : 1;
    if (preferred.includes(family)) weight += 2.5;
    if (landmark && LANDMARK_FAMILIES.includes(family)) weight += 3;
    return weight;
  });
  return rng.weighted(allowed, weights);
};

/** Sky-reflecting glass: mostly blues and blue-greens, a few silvers and one rare bronze. */
const GLASS_TINTS = [
  '#8ab8e8',
  '#6fa3dc',
  '#9cc7ec',
  '#5b8fcf',
  '#7cc0d6',
  '#a9c9e6',
  '#4f7fbf',
  '#8fd0d0',
  '#b8cbe0',
  '#c2a88a',
];
/** Cool whites and greys for cladding; warm stone only occasionally. */
const MASONRY_TINTS = ['#eef1f4', '#dfe5ea', '#cfd6de', '#e8ebee', '#b8c2cc', '#f4f4f2', '#d9d6cf'];
const FRAME_TINTS = ['#2b3139', '#3b434e', '#d7dce2', '#5a6573', '#1e232a'];

export const choosePalette = (rng: Rng, districtColor: string): BuildingPalette => ({
  glass: rng.pick(GLASS_TINTS),
  facade: rng.pick(MASONRY_TINTS),
  frame: rng.pick(FRAME_TINTS),
  // Crown lighting carries the district colour, so districts read at night.
  accent: districtColor,
});
