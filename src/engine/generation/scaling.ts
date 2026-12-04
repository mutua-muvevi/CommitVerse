import { clamp } from '../core/math';
import type { HeightScaleConfig } from '../core/types';

/**
 * Bounded, normalised data-to-dimension scaling.
 *
 * Raw metrics are never mapped straight onto metres: one repository with
 * 50 000 commits would otherwise dwarf the entire city. Values go through a
 * logarithmic curve against the dataset maximum and are clamped into a range.
 */

export const DEFAULT_HEIGHT_SCALE: HeightScaleConfig = {
  minHeight: 14,
  maxHeight: 260,
  zeroIsFlat: true,
};

/**
 * Exponent applied after the log curve. Values above 1 push mid-range
 * entities down a little so the most active ones read as a skyline.
 */
const HEIGHT_CURVE = 2;

const isUsable = (value: number): boolean => Number.isFinite(value) && value > 0;

/** Log-normalises `value` against `domainMax` into 0..1. */
export const logNormalize = (value: number, domainMax: number): number => {
  if (!isUsable(value)) return 0;
  const max = Math.max(domainMax, value);
  if (max <= 0) return 0;
  return clamp(Math.log1p(value) / Math.log1p(max), 0, 1);
};

/**
 * Height in metres for an activity magnitude.
 *
 * - magnitude 0 → 0 when `zeroIsFlat` (the daily skyline rule: no activity, no building)
 * - any positive magnitude → at least `minHeight`
 * - strictly increasing in magnitude, never above `maxHeight`
 */
export const scaleHeight = (
  magnitude: number,
  domainMax: number,
  config: HeightScaleConfig = DEFAULT_HEIGHT_SCALE,
): number => {
  const { minHeight, maxHeight, zeroIsFlat } = config;
  if (!isUsable(magnitude)) return zeroIsFlat ? 0 : minHeight;
  const t = Math.pow(logNormalize(magnitude, domainMax), HEIGHT_CURVE);
  return clamp(minHeight + (maxHeight - minHeight) * t, minHeight, maxHeight);
};

/** Footprint edge length (metres) for a scale value, bounded to [min, max]. */
export const scaleFootprint = (scale: number, domainMax: number, min: number, max: number): number => {
  if (!isUsable(scale)) return min;
  return min + (max - min) * logNormalize(scale, domainMax);
};

export const resolveHeightScale = (partial?: Partial<HeightScaleConfig>): HeightScaleConfig => ({
  ...DEFAULT_HEIGHT_SCALE,
  ...partial,
});
