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
  /** Brightness of the sky dome relative to the horizon; values above 1 are HDR. */
  skyBoost?: number;
}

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
  skyBoost = 2.2,
}: ProceduralEnvironmentProps) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    const geometry = new SphereGeometry(10, 48, 24);
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const skyColor = new Color(sky).multiplyScalar(skyBoost);
    const horizonColor = new Color(horizon).multiplyScalar(1.6);
    const groundColor = new Color(ground);
    const c = new Color();
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i) / 10;
      if (y >= 0) c.copy(horizonColor).lerp(skyColor, smooth(0, 0.55, y));
      else c.copy(horizonColor).lerp(groundColor, smooth(0, -0.25, y));
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const material = new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false });
    const envScene = new Scene();
    envScene.add(new Mesh(geometry, material));

    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(envScene, 0, 0.1, 100);
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;

    geometry.dispose();
    material.dispose();
    pmrem.dispose();
    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, sky, horizon, ground, intensity, skyBoost]);

  return null;
};
