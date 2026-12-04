/**
 * Generalised Hilbert ("gilbert") curve for arbitrary rectangles, after
 * Jakub Červený's public-domain algorithm. Visits every cell of a W × H grid
 * once, moving only between neighbours, and consecutive runs of the curve form
 * compact blobs: ideal for carving a grid into contiguous districts.
 */

const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

const generate = (
  out: Array<[number, number]>,
  x0: number,
  y0: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): void => {
  let x = x0;
  let y = y0;
  const w = Math.abs(ax + ay);
  const h = Math.abs(bx + by);
  const dax = sign(ax);
  const day = sign(ay);
  const dbx = sign(bx);
  const dby = sign(by);

  if (h === 1) {
    for (let i = 0; i < w; i += 1) {
      out.push([x, y]);
      x += dax;
      y += day;
    }
    return;
  }
  if (w === 1) {
    for (let i = 0; i < h; i += 1) {
      out.push([x, y]);
      x += dbx;
      y += dby;
    }
    return;
  }

  let ax2 = Math.floor(ax / 2);
  let ay2 = Math.floor(ay / 2);
  let bx2 = Math.floor(bx / 2);
  let by2 = Math.floor(by / 2);
  const w2 = Math.abs(ax2 + ay2);
  const h2 = Math.abs(bx2 + by2);

  if (2 * w > 3 * h) {
    if (w2 % 2 !== 0 && w > 2) {
      ax2 += dax;
      ay2 += day;
    }
    generate(out, x, y, ax2, ay2, bx, by);
    generate(out, x + ax2, y + ay2, ax - ax2, ay - ay2, bx, by);
  } else {
    if (h2 % 2 !== 0 && h > 2) {
      bx2 += dbx;
      by2 += dby;
    }
    generate(out, x, y, bx2, by2, ax2, ay2);
    generate(out, x + bx2, y + by2, ax, ay, bx - bx2, by - by2);
    generate(
      out,
      x + (ax - dax) + (bx2 - dbx),
      y + (ay - day) + (by2 - dby),
      -bx2,
      -by2,
      -(ax - ax2),
      -(ay - ay2),
    );
  }
};

/** Cells of a width × height grid in gilbert-curve order, as [col, row]. */
export const gilbertCurve = (width: number, height: number): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  if (width <= 0 || height <= 0) return out;
  if (width >= height) generate(out, 0, 0, width, 0, 0, height);
  else generate(out, 0, 0, 0, height, width, 0);
  return out;
};
