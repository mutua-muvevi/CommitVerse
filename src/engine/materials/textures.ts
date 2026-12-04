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

const PX_PER_BAY = 64;
const PX_PER_FLOOR = 64;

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
  roughnessMap: Texture;
}

export type FacadeKind = 'glass' | 'office' | 'residential';

/**
 * Draws an 8-bay × 8-floor facade tile. `paint` draws one window cell into the
 * colour, emissive and roughness canvases.
 */
const drawFacade = (
  kind: FacadeKind,
  anisotropy: number,
  paint: (args: {
    color: CanvasRenderingContext2D;
    emissive: CanvasRenderingContext2D;
    rough: CanvasRenderingContext2D;
    x: number;
    y: number;
    w: number;
    h: number;
    rng: Rng;
  }) => void,
): FacadeTextureSet => {
  const width = FACADE_TILE.bays * PX_PER_BAY;
  const height = FACADE_TILE.floors * PX_PER_FLOOR;
  const color = createCanvas(width, height);
  const emissive = createCanvas(width, height);
  const rough = createCanvas(width, height);
  emissive.ctx.fillStyle = '#000';
  emissive.ctx.fillRect(0, 0, width, height);
  const rng = createRng(`facade:${kind}`);

  for (let floor = 0; floor < FACADE_TILE.floors; floor += 1) {
    for (let bay = 0; bay < FACADE_TILE.bays; bay += 1) {
      paint({
        color: color.ctx,
        emissive: emissive.ctx,
        rough: rough.ctx,
        x: bay * PX_PER_BAY,
        // Canvas y grows downwards; texture v grows upwards. Floor 0 is the bottom row.
        y: height - (floor + 1) * PX_PER_FLOOR,
        w: PX_PER_BAY,
        h: PX_PER_FLOOR,
        rng,
      });
    }
  }

  return {
    map: finish(color.canvas, true, anisotropy),
    emissiveMap: finish(emissive.canvas, true, anisotropy),
    roughnessMap: finish(rough.canvas, false, anisotropy),
  };
};

export const createGlassFacade = (anisotropy: number): FacadeTextureSet =>
  drawFacade('glass', anisotropy, ({ color, emissive, rough, x, y, w, h, rng }) => {
    const spandrel = 10;
    // Vision glass with a soft vertical sky-reflection gradient.
    const g = color.createLinearGradient(0, y, 0, y + h);
    const base = rng.range(150, 190);
    g.addColorStop(0, grey(base + 40));
    g.addColorStop(1, grey(base));
    color.fillStyle = g;
    color.fillRect(x, y, w, h);
    // Opaque spandrel panel at the slab line.
    color.fillStyle = grey(95);
    color.fillRect(x, y + h - spandrel, w, spandrel);
    // Mullions.
    color.fillStyle = grey(55);
    color.fillRect(x, y, 3, h);
    color.fillRect(x + w / 2 - 1, y, 2, h - spandrel);

    rough.fillStyle = grey(18);
    rough.fillRect(x, y, w, h);
    rough.fillStyle = grey(160);
    rough.fillRect(x, y + h - spandrel, w, spandrel);
    rough.fillRect(x, y, 3, h);

    if (rng.chance(0.32)) {
      emissive.fillStyle = windowLight(rng);
      emissive.fillRect(x + 3, y, w - 3, h - spandrel);
      // Blinds partly drawn in some offices.
      if (rng.chance(0.3)) {
        emissive.fillStyle = 'rgba(0,0,0,0.55)';
        emissive.fillRect(x + 3, y, w - 3, (h - spandrel) * rng.range(0.2, 0.6));
      }
    }
  });

export const createOfficeFacade = (anisotropy: number): FacadeTextureSet =>
  drawFacade('office', anisotropy, ({ color, emissive, rough, x, y, w, h, rng }) => {
    const band = Math.round(h * 0.38);
    // Precast concrete band.
    color.fillStyle = grey(rng.range(222, 238));
    color.fillRect(x, y, w, h);
    color.fillStyle = grey(200);
    color.fillRect(x, y + h - band, w, 2);
    // Ribbon window.
    const winTop = y + 4;
    const winH = h - band - 4;
    color.fillStyle = grey(rng.range(62, 84));
    color.fillRect(x, winTop, w, winH);
    color.fillStyle = grey(120);
    color.fillRect(x + w / 2 - 1, winTop, 2, winH);
    color.fillRect(x, winTop, 2, winH);

    rough.fillStyle = grey(225);
    rough.fillRect(x, y, w, h);
    rough.fillStyle = grey(22);
    rough.fillRect(x, winTop, w, winH);

    if (rng.chance(0.3)) {
      emissive.fillStyle = windowLight(rng);
      emissive.fillRect(x + 2, winTop, w - 2, winH);
    }
  });

export const createResidentialFacade = (anisotropy: number): FacadeTextureSet =>
  drawFacade('residential', anisotropy, ({ color, emissive, rough, x, y, w, h, rng }) => {
    color.fillStyle = grey(rng.range(226, 240));
    color.fillRect(x, y, w, h);
    const ww = Math.round(w * 0.56);
    const wh = Math.round(h * 0.56);
    const wx = x + (w - ww) / 2;
    const wy = y + Math.round(h * 0.16);
    // Window frame and glass.
    color.fillStyle = grey(150);
    color.fillRect(wx - 3, wy - 3, ww + 6, wh + 8);
    color.fillStyle = grey(rng.range(58, 80));
    color.fillRect(wx, wy, ww, wh);
    color.fillStyle = grey(170);
    color.fillRect(wx + ww / 2 - 1, wy, 2, wh);

    rough.fillStyle = grey(235);
    rough.fillRect(x, y, w, h);
    rough.fillStyle = grey(20);
    rough.fillRect(wx, wy, ww, wh);

    if (rng.chance(0.3)) {
      emissive.fillStyle = windowLight(rng);
      emissive.fillRect(wx, wy, ww, wh);
      if (rng.chance(0.45)) {
        // Curtains.
        emissive.fillStyle = 'rgba(0,0,0,0.6)';
        emissive.fillRect(wx, wy, ww * rng.range(0.25, 0.5), wh);
      }
    }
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
