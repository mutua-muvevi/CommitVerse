import { describe, expect, it } from 'vitest';
import { createRng, hashString } from '@/engine/core/random';
import { DEFAULT_HEIGHT_SCALE, logNormalize, scaleFootprint, scaleHeight } from '@/engine/generation/scaling';

describe('deterministic random', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createRng('city');
    const b = createRng('city');
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });

  it('produces different sequences for different seeds', () => {
    expect(createRng('a').next()).not.toEqual(createRng('b').next());
  });

  it('keeps values in range', () => {
    const rng = createRng(42);
    for (let i = 0; i < 500; i += 1) {
      const v = rng.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });

  it('hashes strings stably', () => {
    expect(hashString('commitverse')).toBe(hashString('commitverse'));
    expect(hashString('commitverse')).not.toBe(hashString('commitverses'));
  });
});

describe('height scaling', () => {
  const flat = { ...DEFAULT_HEIGHT_SCALE, zeroIsFlat: true };

  it('maps zero activity to flat ground when zeroIsFlat', () => {
    expect(scaleHeight(0, 100, flat)).toBe(0);
  });

  it('maps zero activity to the minimum height when zeroIsFlat is off', () => {
    expect(scaleHeight(0, 100, { ...flat, zeroIsFlat: false })).toBe(flat.minHeight);
  });

  it('gives one contribution a small but real building', () => {
    const h = scaleHeight(1, 100, flat);
    expect(h).toBeGreaterThanOrEqual(flat.minHeight);
    expect(h).toBeLessThan(flat.maxHeight * 0.25);
  });

  it('is strictly increasing in activity', () => {
    let previous = 0;
    for (const value of [1, 2, 5, 12, 25, 60, 100]) {
      const h = scaleHeight(value, 100, flat);
      expect(h).toBeGreaterThan(previous);
      previous = h;
    }
  });

  it('never exceeds the maximum, even for outliers', () => {
    expect(scaleHeight(100, 100, flat)).toBeCloseTo(flat.maxHeight);
    expect(scaleHeight(1_000_000, 100, flat)).toBeLessThanOrEqual(flat.maxHeight);
  });

  it('treats invalid values as no activity', () => {
    expect(scaleHeight(Number.NaN, 100, flat)).toBe(0);
    expect(scaleHeight(-5, 100, flat)).toBe(0);
  });

  it('log-normalises into 0..1', () => {
    expect(logNormalize(0, 10)).toBe(0);
    expect(logNormalize(10, 10)).toBe(1);
    expect(logNormalize(5, 10)).toBeGreaterThan(0.5);
  });

  it('bounds footprints', () => {
    expect(scaleFootprint(0, 100, 10, 20)).toBe(10);
    expect(scaleFootprint(100, 100, 10, 20)).toBe(20);
    expect(scaleFootprint(10_000, 100, 10, 20)).toBe(20);
  });
});
