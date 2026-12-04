'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import {
  BackSide,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  Scene,
  SphereGeometry,
} from 'three';

interface ProceduralEnvironmentProps {
  sky: string;
  horizon: string;
  ground: string;
  intensity: number;
  /** Unit vector towards the sun: adds a bright HDR hotspot for glints on glass. */
  sunDirection: [number, number, number];
  sunColor: string;
  /** 0..1 cloud cover painted on the dome, so reflections are not a flat gradient. */
  clouds: number;
  /** Cubemap face size: higher presets get sharper reflections. */
  size: number;
  /** Brightness of the sky dome relative to the horizon; values above 1 are HDR. */
  skyBoost?: number;
}

/** Cheap deterministic value noise on the sphere for soft cloud banks. */
const cloudNoise = (x: number, y: number, z: number): number => {
  const a = Math.sin(x * 3.1 + z * 1.7) * Math.cos(z * 2.3 - x * 0.9);
  const b = Math.sin(x * 7.3 - y * 4.1 + z * 5.9) * 0.5;
  const c = Math.cos(x * 13.7 + z * 11.3) * 0.25;
  return (a + b + c) / 1.75;
};

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * Image-based lighting without image files: a gradient sky dome (bright sky,
 * glowing horizon band, dark ground) is rendered once into a pre-filtered
 * environment map. This gives glass and metal believable reflections at the
 * cost of a single tiny render, and keeps HDR loaders out of the bundle.
 */
export const ProceduralEnvironment = ({
  sky,
  horizon,
  ground,
  intensity,
  sunDirection,
  sunColor,
  clouds,
  size,
  skyBoost = 2.2,
}: ProceduralEnvironmentProps) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const [sx, sy, sz] = sunDirection;

  useEffect(() => {
    const geometry = new SphereGeometry(10, 96, 48);
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const skyColor = new Color(sky).multiplyScalar(skyBoost);
    const horizonColor = new Color(horizon).multiplyScalar(1.6);
    // Reflected "ground" is a hazy city, not black: glass walls seen from above stay luminous.
    const groundColor = new Color(ground).lerp(new Color(horizon), 0.55);
    const sun = new Color(sunColor);
    const cloudColor = new Color(horizon).lerp(new Color('#ffffff'), 0.6).multiplyScalar(skyBoost * 0.9);
    const c = new Color();
    const glow = new Color();
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i) / 10;
      const y = position.getY(i) / 10;
      const z = position.getZ(i) / 10;
      if (y >= 0) {
        c.copy(horizonColor).lerp(skyColor, smooth(0, 0.55, y));
        // Cloud banks sit low and mid sky.
        const cover =
          smooth(0.15, 0.65, cloudNoise(x, y, z) * 0.5 + 0.5) *
          smooth(0.02, 0.15, y) *
          (1 - smooth(0.5, 0.95, y));
        c.lerp(cloudColor, cover * clouds);
        // Sun hotspot plus a wide glow.
        const d = Math.max(0, x * sx + y * sy + z * sz);
        c.add(glow.copy(sun).multiplyScalar(Math.pow(d, 400) * 40 + Math.pow(d, 12) * 0.9));
      } else {
        c.copy(horizonColor).lerp(groundColor, smooth(0, -0.6, y));
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const material = new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false });
    const envScene = new Scene();
    envScene.add(new Mesh(geometry, material));

    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(envScene, 0, 0.1, 100, { size });
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;

    geometry.dispose();
    material.dispose();
    pmrem.dispose();
    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, sky, horizon, ground, intensity, skyBoost, sunColor, clouds, size, sx, sy, sz]);

  return null;
};
