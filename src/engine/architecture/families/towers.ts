import type { GeometryBuilder } from '../geometry-builder';
import {
  chamferedRectangle,
  ellipse,
  insetPolygon,
  polygonBounds,
  rectangle,
  rotatePolygon,
  scalePolygon,
  type Polygon,
} from '../polygons';
import {
  antenna,
  crownLight,
  entranceCanopy,
  helipad,
  parapet,
  skyGarden,
  spire,
  standardRoof,
} from '../rooftops';
import { CROWN_LIGHT_THRESHOLD, FLOOR_HEIGHT, type FamilyGenerator } from '../spec';

/**
 * Glass and steel tower families: curtain-wall boxes, tapering, twisting and
 * curved towers. Each stays inside its width × depth footprint (only the
 * entrance canopy reaches out, towards the street).
 */

/** Vertical mullion fins spaced along each face of a polygon. */
const fins = (b: GeometryBuilder, polygon: Polygon, y0: number, y1: number, spacing: number): void => {
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const c = polygon[(i + 1) % polygon.length]!;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const count = Math.max(1, Math.floor(len / spacing));
    for (let k = 0; k <= count; k += 1) {
      const t = k / count;
      const x = a[0] + (c[0] - a[0]) * t;
      const z = a[1] + (c[1] - a[1]) * t;
      b.box('metal', x * 0.995, y0, z * 0.995, 0.32, y1 - y0, 0.32);
    }
  }
};

/** Horizontal slab edges every few floors, slightly proud of the facade. */
const slabBands = (
  b: GeometryBuilder,
  polygonAt: (y: number) => Polygon,
  y0: number,
  y1: number,
  every: number,
): void => {
  const step = FLOOR_HEIGHT * every;
  const maxBands = 28;
  const count = Math.min(maxBands, Math.floor((y1 - y0) / step));
  const actualStep = (y1 - y0) / Math.max(1, count + 1);
  for (let i = 1; i <= count; i += 1) {
    const y = y0 + i * actualStep;
    b.walls('concrete', scalePolygon(polygonAt(y), 1.012), y, y + 0.45, { facadeUv: false });
  }
};

export const glassTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const chamfer = rng.chance(0.5) ? Math.min(width, depth) * rng.range(0.08, 0.16) : 0;
  const base = chamfer > 0 ? chamferedRectangle(width, depth, chamfer) : rectangle(width, depth);

  const plinth = Math.min(FLOOR_HEIGHT * 1.5, height * 0.12);
  const crown = Math.min(FLOOR_HEIGHT * 2, height * 0.08);
  const hasSetback = height > 80 && rng.chance(0.55);
  const setbackY = hasSetback
    ? Math.round((height * rng.range(0.55, 0.72)) / FLOOR_HEIGHT) * FLOOR_HEIGHT
    : height;
  const upper = hasSetback ? insetPolygon(base, Math.min(width, depth) * 0.12) : base;

  // Optional sky garden in the lower shaft.
  const gardenY =
    height > 100 && rng.chance(0.45)
      ? Math.round((Math.min(setbackY, height) * rng.range(0.45, 0.65)) / FLOOR_HEIGHT) * FLOOR_HEIGHT
      : null;
  const gardenH = FLOOR_HEIGHT * 2;

  // Stone plinth, then the curtain wall.
  b.walls('concrete', base, 0, plinth, { facadeUv: false });
  if (gardenY !== null && gardenY > plinth && gardenY + gardenH < setbackY) {
    b.walls('glass', insetPolygon(base, 0.15), plinth, gardenY);
    skyGarden(b, base, gardenY, gardenH, rng);
    b.walls('glass', insetPolygon(base, 0.15), gardenY + gardenH, setbackY);
  } else {
    b.walls('glass', insetPolygon(base, 0.15), plinth, setbackY);
  }
  if (hasSetback) {
    b.cap('roof', base, setbackY);
    if (detail === 'high') parapet(b, base, setbackY, 1.2, 'metal');
    b.walls('glass', upper, setbackY, height - crown);
  } else {
    b.walls('glass', base, setbackY, height - crown);
  }

  // Louvred mechanical crown.
  const crownPoly = insetPolygon(upper, 0.6);
  b.walls('metal', crownPoly, height - crown, height, { facadeUv: false });

  if (detail === 'high') {
    fins(b, base, plinth, setbackY, 6);
    if (hasSetback) fins(b, upper, setbackY, height - crown, 6);
    entranceCanopy(b, width, depth);
  }

  if (spec.landmark && rng.chance(0.5)) {
    b.cap('roof', crownPoly, height);
    if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, crownPoly, height - 0.8);
    spire(b, height, Math.min(width, depth) * 0.12, height * 0.14);
  } else if (spec.landmark && detail === 'high') {
    b.cap('roof', crownPoly, height);
    if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, crownPoly, height - 0.8);
    helipad(b, height, Math.min(width, depth) * 0.3);
  } else {
    standardRoof(b, crownPoly, height, spec, rng);
  }
};

export const taperedTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const base = chamferedRectangle(width, depth, Math.min(width, depth) * rng.range(0.1, 0.22));
  const topScale = rng.range(0.48, 0.66);
  const segments = 8;
  const spireHeight = spec.landmark ? height * 0.16 : 0;
  const bodyTop = height - spireHeight;
  const shapeAt = (y: number): Polygon => scalePolygon(base, 1 - (1 - topScale) * (y / bodyTop));

  for (let i = 0; i < segments; i += 1) {
    const y0 = (bodyTop * i) / segments;
    const y1 = (bodyTop * (i + 1)) / segments;
    b.loft('glass', shapeAt(y0), shapeAt(y1), y0, y1);
  }

  if (detail === 'high') {
    slabBands(b, shapeAt, 0, bodyTop, 4);
    entranceCanopy(b, width, depth);
  }

  const roof = shapeAt(bodyTop);
  if (spec.landmark) {
    b.cap('roof', roof, bodyTop);
    if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, roof, bodyTop - 0.8);
    const r = polygonBounds(roof);
    spire(b, bodyTop, Math.min(r.maxX - r.minX, r.maxZ - r.minZ) * 0.3, spireHeight);
  } else {
    standardRoof(b, roof, bodyTop, spec, rng);
  }
};

export const twistingTower: FamilyGenerator = (b, spec, rng) => {
  const { width, height, detail } = spec;
  // A square plate, rotated floor by floor. Inscribed so the corners never leave the footprint.
  const plate = chamferedRectangle(width * 0.72, width * 0.72, width * 0.06);
  const totalTwist = rng.range(0.55, 1.15) * (rng.chance(0.5) ? 1 : -1);
  const crown = FLOOR_HEIGHT * 2;
  const bodyTop = height - crown;
  const segments = Math.min(28, Math.max(10, Math.round(bodyTop / (FLOOR_HEIGHT * 3))));
  const shapeAt = (y: number): Polygon => rotatePolygon(plate, totalTwist * (y / bodyTop));

  for (let i = 0; i < segments; i += 1) {
    const y0 = (bodyTop * i) / segments;
    const y1 = (bodyTop * (i + 1)) / segments;
    b.loft('glass', shapeAt(y0), shapeAt(y1), y0, y1);
    if (detail === 'high') {
      b.walls('concrete', scalePolygon(shapeAt(y1), 1.04), y1, y1 + 0.5, { facadeUv: false });
    }
  }

  const top = shapeAt(bodyTop);
  b.walls('metal', insetPolygon(top, 0.4), bodyTop, height, { facadeUv: false });
  b.cap('roof', insetPolygon(top, 0.4), height);
  if (spec.activity >= CROWN_LIGHT_THRESHOLD) crownLight(b, insetPolygon(top, 0.4), height - 1);
  if (detail === 'high') entranceCanopy(b, width * 0.72, width * 0.72);
  if (spec.landmark || detail === 'high') antenna(b, 0, height, 0, Math.min(36, height * 0.12 + 8));
};

export const curvedTower: FamilyGenerator = (b, spec, rng) => {
  const { width, depth, height, detail } = spec;
  const segments = detail === 'high' ? 32 : 20;
  const outer = ellipse(width / 2, depth / 2, segments);
  const shaft = scalePolygon(outer, 0.86);
  const hasDeck = height > 90;
  const deckY = hasDeck ? height - FLOOR_HEIGHT * rng.range(3, 5) : height;

  // Wider podium drum, then the slender shaft.
  const podiumH = Math.min(FLOOR_HEIGHT * 3, height * 0.15);
  b.walls('glass', outer, 0, podiumH, { smooth: true });
  b.cap('roof', outer, podiumH);
  if (detail === 'high') parapet(b, outer, podiumH, 1, 'metal');
  const gardenY =
    deckY - podiumH > 60 && rng.chance(0.5)
      ? Math.round((podiumH + deckY) / 2 / FLOOR_HEIGHT) * FLOOR_HEIGHT
      : null;
  if (gardenY !== null) {
    b.walls('glass', shaft, podiumH, gardenY, { smooth: true });
    skyGarden(b, shaft, gardenY, FLOOR_HEIGHT * 2, rng, true);
    b.walls('glass', shaft, gardenY + FLOOR_HEIGHT * 2, deckY, { smooth: true });
  } else {
    b.walls('glass', shaft, podiumH, deckY, { smooth: true });
  }

  if (detail === 'high') {
    slabBands(b, () => shaft, podiumH, deckY, 8);
    entranceCanopy(b, width, depth);
  }

  if (hasDeck) {
    // Observation deck: a cantilevered glass ring with a lit soffit.
    const deck = scalePolygon(outer, 0.98);
    b.walls('concrete', deck, deckY, deckY + 0.8, { facadeUv: false });
    b.cap('roof', deck, deckY + 0.8);
    b.walls('accent', scalePolygon(deck, 1.004), deckY, deckY + 0.25, { facadeUv: false });
    b.walls('glass', scalePolygon(outer, 0.8), deckY + 0.8, height, { smooth: true });
    if (detail === 'high')
      b.walls('glass', scalePolygon(deck, 0.99), deckY + 0.8, deckY + 2, { facadeUv: false });
    b.cap('roof', scalePolygon(outer, 0.8), height);
    antenna(b, 0, height, 0, Math.min(40, height * 0.16));
  } else {
    standardRoof(b, shaft, height, spec, rng);
  }
};
