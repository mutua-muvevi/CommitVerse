import type { GeometryBuilder } from '../geometry-builder';
import { chamferedRectangle, insetPolygon, rectangle, translatePolygon, type Polygon } from '../polygons';
import {
  antenna,
  crownLight,
  entranceCanopy,
  parapet,
  planter,
  roofGarden,
  spire,
  standardRoof,
} from '../rooftops';
import { CROWN_LIGHT_THRESHOLD, FLOOR_HEIGHT, type FamilyGenerator } from '../spec';

/**
 * Masonry and mixed families: commercial blocks, residential towers with
 * balconies, stepped art-deco setbacks and podium towers with roof gardens.
 */

/** Vertical piers at the corners of a rectangle. */
const cornerPiers = (b: GeometryBuilder, width: number, depth: number, y0: number, y1: number): void => {
  const s = 0.9;
  for (const [x, z] of [
    [-width / 2 + s / 2, -depth / 2 + s / 2],
    [-width / 2 + s / 2, depth / 2 - s / 2],
    [width / 2 - s / 2, depth / 2 - s / 2],
    [width / 2 - s / 2, -depth / 2 + s / 2],
  ] as const) {
    b.box('concrete', x, y0, z, s + 0.2, y1 - y0, s + 0.2);
  }
};

export const commercialBlock: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const footprint = rectangle(width, depth);
  const shopfront = Math.min(FLOOR_HEIGHT * 1.3, height * 0.25);

  // Glazed shopfront at street level, banded office floors above.
  b.walls('glass', insetPolygon(footprint, 0.4), 0, shopfront);
  b.walls('concrete', footprint, shopfront, shopfront + 0.6, { facadeUv: false });
  b.walls('office', footprint, shopfront + 0.6, height);

  if (detail === 'high') {
    cornerPiers(b, width, depth, shopfront, height);
    entranceCanopy(b, width, depth);
  }
  standardRoof(b, footprint, height, spec, rng);
};

export const residentialTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  // Balconies project 1.5 m from the long faces, so the mass is set back to stay in the footprint.
  const balconyDepth = 1.5;
  const massDepth = depth - balconyDepth * 2;
  const mass = rectangle(width, massDepth);
  const lobby = FLOOR_HEIGHT * 1.4;

  b.walls('concrete', mass, 0, lobby, { facadeUv: false });
  b.walls('residential', mass, lobby, height);

  if (detail === 'high') {
    const floors = Math.floor((height - lobby) / FLOOR_HEIGHT);
    const stack = rng.chance(0.5);
    const balconyWidth = width * (stack ? 0.32 : 0.78);
    for (let f = 1; f < floors; f += 1) {
      const y = lobby + f * FLOOR_HEIGHT - 0.25;
      for (const side of [1, -1] as const) {
        const z = side * (massDepth / 2 + balconyDepth / 2);
        const xs = stack ? [-width * 0.25, width * 0.25] : [0];
        for (const x of xs) {
          b.box('concrete', x, y, z, balconyWidth, 0.25, balconyDepth);
          // Glass balustrade on the outer edge.
          b.box('glass', x, y + 0.25, z + side * (balconyDepth / 2 - 0.05), balconyWidth, 1.05, 0.08);
          // Greenery: planted balconies on alternating floors.
          if ((f + (side > 0 ? 0 : 1)) % 2 === 0) {
            planter(b, x, y + 0.25, z + side * (balconyDepth / 2 - 0.45), balconyWidth * 0.8, 0.6);
          }
        }
      }
    }
    entranceCanopy(b, width, massDepth);
  }

  if (spec.complexity > 0.45 || rng.chance(0.35)) {
    b.cap('roof', mass, height);
    if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, mass, height - 0.8);
    if (detail === 'high') {
      parapet(b, mass, height, 1.2);
      roofGarden(b, mass, height, rng);
    }
  } else {
    standardRoof(b, mass, height, spec, rng);
  }
};

export const steppedTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const tiers = Math.min(5, 3 + Math.round(spec.complexity * 2));
  const spireHeight = spec.landmark ? height * 0.14 : 0;
  const bodyTop = height - spireHeight;
  // Tier heights shrink as the tower rises, art-deco style.
  const weights = Array.from({ length: tiers }, (_, i) => Math.pow(0.62, i));
  const total = weights.reduce((s, w) => s + w, 0);
  const shrink = rng.range(0.14, 0.2);
  const chamfer = rng.chance(0.4);

  let y = 0;
  let w = width;
  let d = depth;
  let roof: Polygon = rectangle(w, d);
  for (let t = 0; t < tiers; t += 1) {
    const h = (bodyTop * weights[t]!) / total;
    const tierTop = t === tiers - 1 ? bodyTop : Math.round((y + h) / FLOOR_HEIGHT) * FLOOR_HEIGHT;
    const poly = chamfer ? chamferedRectangle(w, d, Math.min(w, d) * 0.12) : rectangle(w, d);
    b.walls('office', poly, y, tierTop);
    if (detail === 'high') cornerPiers(b, w, d, y, tierTop);
    b.cap('roof', poly, tierTop);
    if (t < tiers - 1 && detail === 'high') {
      // Setback terraces: alternate between planted terraces and parapets.
      if (t % 2 === 1 || spec.complexity > 0.6) roofGarden(b, poly, tierTop, rng);
      else parapet(b, poly, tierTop, 1.1);
    }
    roof = poly;
    y = tierTop;
    w *= 1 - shrink;
    d *= 1 - shrink;
  }

  if (detail === 'high') entranceCanopy(b, width, depth);
  if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, roof, bodyTop - 0.8);
  if (spec.landmark) {
    // Stacked crown drums under the spire.
    const r = Math.min(w, d) / (1 - shrink) / 2;
    b.cylinder('concrete', 0, bodyTop, 0, r * 0.7, FLOOR_HEIGHT, 12);
    b.cylinder('metal', 0, bodyTop + FLOOR_HEIGHT, 0, r * 0.5, FLOOR_HEIGHT * 0.8, 12);
    spire(b, bodyTop + FLOOR_HEIGHT * 1.8, r * 0.4, spireHeight - FLOOR_HEIGHT * 1.8);
  } else if (detail === 'high') {
    parapet(b, roof, bodyTop, 1.1);
    if (rng.chance(0.4)) antenna(b, 0, bodyTop, 0, Math.min(18, height * 0.1 + 4));
  }
};

export const podiumTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const podiumH = Math.min(Math.max(FLOOR_HEIGHT * 3, height * 0.22), FLOOR_HEIGHT * 6);
  const podium = rectangle(width, depth);

  b.walls('glass', insetPolygon(podium, 0.3), 0, FLOOR_HEIGHT * 1.3);
  b.walls('office', podium, FLOOR_HEIGHT * 1.3, podiumH);
  b.cap('roof', podium, podiumH);

  if (height <= podiumH + FLOOR_HEIGHT * 2) {
    // Too low for a tower: a garden-roofed pavilion.
    if (detail === 'high') {
      parapet(b, podium, podiumH, 1);
      roofGarden(b, podium, podiumH, rng);
      entranceCanopy(b, width, depth);
    }
    return;
  }

  // Slender tower set towards the back of the podium, roof garden in front.
  const tw = width * rng.range(0.52, 0.64);
  const td = depth * rng.range(0.5, 0.6);
  const offsetZ = -(depth - td) / 2 + 1;
  const tower = translatePolygon(chamferedRectangle(tw, td, Math.min(tw, td) * 0.1), 0, offsetZ);
  b.walls('glass', tower, podiumH, height);

  if (detail === 'high') {
    parapet(b, podium, podiumH, 1.1);
    const garden = translatePolygon(rectangle(width - 2, depth - td - 3), 0, (td + 1) / 2);
    roofGarden(b, garden, podiumH, rng);
    entranceCanopy(b, width, depth);
  }
  standardRoof(b, tower, height, spec, rng);
};
