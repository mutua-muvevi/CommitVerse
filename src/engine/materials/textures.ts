import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { createRng, type Rng } from '../core/random';
import { FACADE_TILE } from '../architecture/geometry-builder';

/**
 * Procedural textures drawn on canvases at start-up: no image downloads, tiny
 * memory footprint, and every texture tiles seamlessly. Facade textures are
 * near-neutral so per-building vertex colours can tint them.
 *
 * Browser-only (needs a canvas).
 */

const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return { canvas, ctx };
};

const finish = (canvas: HTMLCanvasElement, srgb: boolean, anisotropy: number): Texture => {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};

const grey = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

/** Warm or cool interior light colour for a lit window. */
const windowLight = (rng: Rng): string => {
  const warm = rng.chance(0.72);
  const k = rng.range(0.55, 1);
  const [r, g, b] = warm ? [255, 206, 140] : [205, 225, 255];
  return `rgb(${(r * k) | 0},${(g * k) | 0},${(b * k) | 0})`;
};

export interface FacadeTextureSet {
  map: Texture;
  emissiveMap: Texture;
  /** Packed material map: G = roughness, B = metalness (three.js convention). */
  ormMap: Texture;
}

export type FacadeKind = 'glass' | 'office' | 'residential';

/** Facade texel density per bay / floor for each quality preset. */
export const FACADE_RESOLUTION = { low: 32, medium: 64, high: 128 } as const;

interface CellPainter {
  (args: {
    /** Draws a rectangle on the colour, ORM and emissive canvases at once. */
    paint: (
      rect: [number, number, number, number],
      layer: { color?: number; rough?: number; metal?: number; light?: string | null },
    ) => void;
    x: number;
    y: number;
    w: number;
    h: number;
    rng: Rng;
  }): void;
}

/**
 * Draws an 8-bay × 8-floor facade tile. Colours stay close to neutral grey so
 * each building's vertex colour (its palette) tints the whole facade, and
 * glass is near-uniform: the look comes from reflections, not from noisy
 * per-window colours, which read as pixels from a distance.
 */
const drawFacade = (
  kind: FacadeKind,
  px: number,
  anisotropy: number,
  cell: CellPainter,
): FacadeTextureSet => {
  const width = FACADE_TILE.bays * px;
  const height = FACADE_TILE.floors * px;
  const color = createCanvas(width, height);
  const orm = createCanvas(width, height);
  const emissive = createCanvas(width, height);
  emissive.ctx.fillStyle = '#000';
  emissive.ctx.fillRect(0, 0, width, height);
  const rng = createRng(`facade:${kind}`);

  const paint: Parameters<CellPainter>[0]['paint'] = ([rx, ry, rw, rh], layer) => {
    if (layer.color !== undefined) {
      color.ctx.fillStyle = grey(layer.color);
      color.ctx.fillRect(rx, ry, rw, rh);
    }
    if (layer.rough !== undefined || layer.metal !== undefined) {
      orm.ctx.fillStyle = `rgb(255,${Math.round((layer.rough ?? 1) * 255)},${Math.round((layer.metal ?? 0) * 255)})`;
      orm.ctx.fillRect(rx, ry, rw, rh);
    }
    if (layer.light !== undefined) {
      emissive.ctx.fillStyle = layer.light ?? '#000';
      emissive.ctx.fillRect(rx, ry, rw, rh);
    }
  };

  for (let floor = 0; floor < FACADE_TILE.floors; floor += 1) {
    for (let bay = 0; bay < FACADE_TILE.bays; bay += 1) {
      // Canvas y grows downwards; texture v grows upwards. Floor 0 is the bottom row.
      cell({ paint, x: bay * px, y: height - (floor + 1) * px, w: px, h: px, rng });
    }
  }

  return {
    map: finish(color.canvas, true, anisotropy),
    emissiveMap: finish(emissive.canvas, true, anisotropy),
    ormMap: finish(orm.canvas, false, anisotropy),
  };
};

/** Lit window: warm or cool interior light, sometimes with blinds. */
const litWindow = (rng: Rng, chance: number): string | null => (rng.chance(chance) ? windowLight(rng) : null);

/** Unitised curtain wall: vision glass, a slim spandrel at each slab, fine mullions. */
export const createGlassFacade = (px: number, anisotropy: number): FacadeTextureSet =>
  drawFacade('glass', px, anisotropy, ({ paint, x, y, w, h, rng }) => {
    const u = w / 64;
    const spandrel = Math.max(2, Math.round(7 * u));
    const tone = 212 + rng.range(-3, 3);
    paint([x, y, w, h], { color: tone, rough: 0.06, metal: 0.78, light: litWindow(rng, 0.3) });
    // A faint vertical gradient within each pane: sky reflections are never perfectly flat.
    paint([x, y, w, Math.round(h * 0.25)], { color: tone + 6 });
    paint([x, y + h - spandrel, w, spandrel], { color: 168, rough: 0.22, metal: 0.8, light: null });
    paint([x, y, Math.max(1, Math.round(2 * u)), h], { color: 140, rough: 0.35, metal: 0.95, light: null });
    paint([x + w / 2, y, Math.max(1, Math.round(u)), h - spandrel], { color: 175, rough: 0.3, metal: 0.95 });
  });

/** Modern office: continuous ribbon glazing between slim aluminium bands. */
export const createOfficeFacade = (px: number, anisotropy: number): FacadeTextureSet =>
  drawFacade('office', px, anisotropy, ({ paint, x, y, w, h, rng }) => {
    const u = w / 64;
    const band = Math.round(h * 0.3);
    paint([x, y, w, h - band], {
      color: 200 + rng.range(-3, 3),
      rough: 0.07,
      metal: 0.75,
      light: litWindow(rng, 0.3),
    });
    paint([x, y + h - band, w, band], { color: 236, rough: 0.45, metal: 0.35, light: null });
    paint([x, y + h - band, w, Math.max(1, Math.round(u))], { color: 210 });
    paint([x, y, Math.max(1, Math.round(2 * u)), h - band], {
      color: 150,
      rough: 0.35,
      metal: 0.95,
      light: null,
    });
  });

/** Residential: light walls with tall glazed windows and balcony doors. */
export const createResidentialFacade = (px: number, anisotropy: number): FacadeTextureSet =>
  drawFacade('residential', px, anisotropy, ({ paint, x, y, w, h, rng }) => {
    const u = w / 64;
    paint([x, y, w, h], { color: 240, rough: 0.75, metal: 0, light: null });
    const ww = Math.round(w * 0.72);
    const wh = Math.round(h * 0.66);
    const wx = x + Math.round((w - ww) / 2);
    const wy = y + Math.round(h * 0.12);
    const frame = Math.max(1, Math.round(2 * u));
    paint([wx - frame, wy - frame, ww + 2 * frame, wh + 2 * frame], { color: 120, rough: 0.4, metal: 0.6 });
    paint([wx, wy, ww, wh], {
      color: 188 + rng.range(-3, 3),
      rough: 0.06,
      metal: 0.88,
      light: litWindow(rng, 0.3),
    });
    paint([wx + ww / 2, wy, Math.max(1, Math.round(u)), wh], {
      color: 150,
      rough: 0.35,
      metal: 0.9,
      light: null,
    });
  });

/** Asphalt road tile: one repeat covers 16 m of road; lane markings run along U. */
export const createRoadTexture = (anisotropy: number): Texture => {
  const { canvas, ctx } = createCanvas(256, 256);
  const rng = createRng('asphalt');
  ctx.fillStyle = '#3a3d42';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i += 1) {
    const v = rng.range(40, 80);
    ctx.fillStyle = grey(v, 0.5);
    ctx.fillRect(rng.range(0, 256), rng.range(0, 256), 2, 2);
  }
  // Edge lines (V = across the road).
  ctx.fillStyle = 'rgba(235,235,225,0.85)';
  ctx.fillRect(0, 14, 256, 4);
  ctx.fillRect(0, 238, 256, 4);
  // Dashed centre line.
  ctx.fillStyle = 'rgba(244,200,80,0.95)';
  ctx.fillRect(0, 124, 140, 4);
  ctx.fillRect(0, 130, 140, 4);
  return finish(canvas, true, anisotropy);
};

/** Intersection tile with zebra crossings on all four sides. */
export const createIntersectionTexture = (anisotropy: number): Texture => {
  const { canvas, ctx } = createCanvas(256, 256);
  const rng = createRng('intersection');
  ctx.fillStyle = '#383b40';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i += 1) {
    ctx.fillStyle = grey(rng.range(40, 80), 0.5);
    ctx.fillRect(rng.range(0, 256), rng.range(0, 256), 2, 2);
  }
  ctx.fillStyle = 'rgba(240,240,235,0.9)';
  const stripe = 10;
  for (let s = 24; s < 232; s += stripe * 2) {
    ctx.fillRect(s, 2, stripe, 30); // north
    ctx.fillRect(s, 224, stripe, 30); // south
    ctx.fillRect(2, s, 30, stripe); // west
    ctx.fillRect(224, s, 30, stripe); // east
  }
  return finish(canvas, true, anisotropy);
};

/** Sidewalk paving: square slabs, one repeat = 4 m. */
export const createPavingTexture = (anisotropy: number): Texture => {
  const { canvas, ctx } = createCanvas(256, 256);
  const rng = createRng('paving');
  const slabs = 4;
  const size = 256 / slabs;
  for (let i = 0; i < slabs; i += 1) {
    for (let j = 0; j < slabs; j += 1) {
      ctx.fillStyle = grey(rng.range(150, 172));
      ctx.fillRect(i * size, j * size, size, size);
    }
  }
  ctx.strokeStyle = grey(118);
  ctx.lineWidth = 2;
  for (let i = 0; i <= slabs; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * size, 0);
    ctx.lineTo(i * size, 256);
    ctx.moveTo(0, i * size);
    ctx.lineTo(256, i * size);
    ctx.stroke();
  }
  return finish(canvas, true, anisotropy);
};

/** Grass with subtle mowing stripes and noise; one repeat = 8 m. */
export const createGrassTexture = (anisotropy: number): Texture => {
  const { canvas, ctx } = createCanvas(256, 256);
  const rng = createRng('grass');
  for (let s = 0; s < 4; s += 1) {
    ctx.fillStyle = s % 2 === 0 ? '#5f8a45' : '#58823f';
    ctx.fillRect(0, s * 64, 256, 64);
  }
  for (let i = 0; i < 5000; i += 1) {
    const g = rng.range(100, 160) | 0;
    ctx.fillStyle = `rgba(${(g * 0.55) | 0},${g},${(g * 0.4) | 0},0.35)`;
    ctx.fillRect(rng.range(0, 256), rng.range(0, 256), 1.5, 3);
  }
  return finish(canvas, true, anisotropy);
};
