import { describe, expect, it } from 'vitest';
import { gilbertCurve } from '@/engine/generation/space-filling';

describe('gilbert curve', () => {
  for (const [w, h] of [
    [1, 1],
    [2, 3],
    [5, 5],
    [6, 4],
    [7, 3],
    [9, 8],
    [3, 10],
  ] as const) {
    it(`visits every cell of ${w}×${h} once, stepping between neighbours`, () => {
      const cells = gilbertCurve(w, h);
      expect(cells).toHaveLength(w * h);
      expect(new Set(cells.map(([x, y]) => `${x},${y}`)).size).toBe(w * h);
      for (const [x, y] of cells) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(h);
      }
      for (let i = 1; i < cells.length; i += 1) {
        const [ax, ay] = cells[i - 1]!;
        const [bx, by] = cells[i]!;
        // Odd-sized grids may need one diagonal step; never a jump.
        expect(Math.max(Math.abs(ax - bx), Math.abs(ay - by))).toBe(1);
      }
    });
  }
});
