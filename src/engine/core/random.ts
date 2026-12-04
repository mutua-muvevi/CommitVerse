/**
 * Deterministic pseudo-random utilities.
 *
 * The city generator must produce the same city for the same input data, so
 * nothing in the engine may call Math.random(). Every random decision is drawn
 * from a generator seeded by a stable string (city seed + entity id).
 */

/** 32-bit FNV-1a hash of a string. Stable across platforms. */
export const hashString = (value: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

export interface Rng {
  /** Float in [0, 1). */
  next: () => number;
  /** Float in [min, max). */
  range: (min: number, max: number) => number;
  /** Integer in [min, max] (inclusive). */
  int: (min: number, max: number) => number;
  /** True with the given probability. */
  chance: (probability: number) => boolean;
  /** Uniformly picks one element. Throws on an empty array. */
  pick: <T>(items: readonly T[]) => T;
  /** Picks one element using relative weights. */
  weighted: <T>(items: readonly T[], weights: readonly number[]) => T;
  /** Derives an independent generator for a sub-task. */
  fork: (label: string) => Rng;
}

/** Mulberry32: small, fast and good enough for procedural content. */
const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const createRng = (seed: string | number): Rng => {
  const numericSeed = typeof seed === 'number' ? seed >>> 0 : hashString(seed);
  const next = mulberry32(numericSeed);

  const rng: Rng = {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    chance: (probability) => next() < probability,
    pick: (items) => {
      if (items.length === 0) throw new Error('Cannot pick from an empty array');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    weighted: (items, weights) => {
      if (items.length === 0 || items.length !== weights.length) {
        throw new Error('weighted() needs matching, non-empty items and weights');
      }
      const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
      let roll = next() * total;
      for (let i = 0; i < items.length; i += 1) {
        roll -= Math.max(0, weights[i] ?? 0);
        if (roll < 0) return items[i] as (typeof items)[number];
      }
      return items[items.length - 1] as (typeof items)[number];
    },
    fork: (label) => createRng(hashString(`${numericSeed}:${label}`)),
  };

  return rng;
};
