'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, PerspectiveCamera, SRGBColorSpace, type Sprite } from 'three';

/**
 * Screen-space text label drawn into a canvas texture and shown as a sprite.
 * Unlike DOM overlays, sprites cost nothing per frame, never fight the UI for
 * z-order, and need no extra React roots.
 */

const PIXEL_RATIO = 2;
const FONT = '600 13px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

const drawLabel = (text: string, dotColor: string | null, variant: 'dark' | 'light') => {
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = FONT;
  const padX = 10;
  const dot = dotColor ? 14 : 0;
  const width = Math.ceil(measure.measureText(text).width + padX * 2 + dot);
  const height = 24;

  const canvas = document.createElement('canvas');
  canvas.width = width * PIXEL_RATIO;
  canvas.height = height * PIXEL_RATIO;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, width - 1, height - 1, variant === 'dark' ? 12 : 7);
  ctx.fillStyle = variant === 'dark' ? 'rgba(9,9,11,0.72)' : 'rgba(255,255,255,0.94)';
  ctx.fill();
  if (dotColor) {
    ctx.strokeStyle = dotColor;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(padX + 3.5, height / 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
  }
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = variant === 'dark' ? '#f4f4f5' : '#18181b';
  ctx.fillText(text, padX + dot, height / 2 + 0.5);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return { texture, width, height };
};

interface LabelSpriteProps {
  text: string;
  position: [number, number, number];
  dotColor?: string | null;
  variant?: 'dark' | 'light';
  opacity?: number;
}

export const LabelSprite = ({
  text,
  position,
  dotColor = null,
  variant = 'dark',
  opacity = 1,
}: LabelSpriteProps) => {
  const sprite = useRef<Sprite>(null);
  const size = useThree((s) => s.size);
  const label = useMemo(() => drawLabel(text, dotColor, variant), [text, dotColor, variant]);
  useEffect(() => () => label.texture.dispose(), [label]);

  // Keep a constant on-screen pixel size whatever the field of view.
  useFrame(({ camera }) => {
    if (!sprite.current) return;
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 45;
    const unitsPerPixel = (2 * Math.tan((fov * Math.PI) / 360)) / size.height;
    sprite.current.scale.set(label.width * unitsPerPixel, label.height * unitsPerPixel, 1);
  });

  return (
    <sprite ref={sprite} position={position} renderOrder={1000} raycast={() => null}>
      <spriteMaterial
        map={label.texture}
        transparent
        opacity={opacity}
        depthTest={false}
        depthWrite={false}
        sizeAttenuation={false}
        toneMapped={false}
      />
    </sprite>
  );
};
