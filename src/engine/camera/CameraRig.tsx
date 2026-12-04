'use client';

import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type ComponentRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import type { CityModel } from '../core/types';
import { aerialPose, poseFor, type CameraCommand, type CameraPose } from './presets';

type Controls = ComponentRef<typeof CameraControls>;

const KEY_BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  rotateLeft: ['KeyQ'],
  rotateRight: ['KeyE'],
} as const;

const isTyping = (): boolean => {
  const el = document.activeElement;
  return (
    !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable)
  );
};

/** Keyboard navigation: WASD / arrows to move, Q / E to orbit. Speed scales with altitude. */
const useKeyboardNavigation = (controls: React.RefObject<Controls | null>) => {
  const pressed = useRef(new Set<string>());

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!isTyping()) pressed.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => pressed.current.delete(e.code);
    const clear = () => pressed.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c || pressed.current.size === 0) return;
    const has = (keys: readonly string[]) => keys.some((k) => pressed.current.has(k));
    const speed = Math.max(20, c.distance * 0.9) * Math.min(delta, 0.05);
    if (has(KEY_BINDINGS.forward)) c.forward(speed, false);
    if (has(KEY_BINDINGS.back)) c.forward(-speed, false);
    if (has(KEY_BINDINGS.left)) c.truck(-speed, 0, false);
    if (has(KEY_BINDINGS.right)) c.truck(speed, 0, false);
    if (has(KEY_BINDINGS.rotateLeft)) c.rotate(-1.2 * Math.min(delta, 0.05), 0, false);
    if (has(KEY_BINDINGS.rotateRight)) c.rotate(1.2 * Math.min(delta, 0.05), 0, false);
  });
};

interface CameraRigProps {
  city: CityModel;
  command: CameraCommand | null;
}

/**
 * Orbit / pan / zoom camera with smooth transitions between the aerial,
 * isometric, street-level and building-inspection presets.
 */
export const CameraRig = ({ city, command }: CameraRigProps) => {
  const controls = useRef<Controls>(null);
  const camera = useThree((s) => s.camera);
  useKeyboardNavigation(controls);

  const extent = Math.max(city.bounds.maxX - city.bounds.minX, city.bounds.maxZ - city.bounds.minZ);

  // Scale the near plane with viewing distance: keeps depth precision high enough that
  // distant ground layers do not z-fight, while still allowing street-level close-ups.
  useFrame(() => {
    const c = controls.current;
    if (!(camera instanceof PerspectiveCamera) || !c) return;
    const near = Math.min(20, Math.max(0.5, c.distance * 0.01));
    if (Math.abs(camera.near - near) / near > 0.1) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  });

  const apply = (pose: CameraPose, animate: boolean) => {
    const c = controls.current;
    if (!c) return;
    if (camera instanceof PerspectiveCamera && camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    void c.setLookAt(...pose.position, ...pose.target, animate);
  };

  // Frame the whole city whenever a new city is loaded.
  useEffect(() => {
    apply(aerialPose(city, camera instanceof PerspectiveCamera ? camera.aspect : 16 / 9), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  useEffect(() => {
    if (!command) return;
    // Inspection keeps the current compass direction, so the camera does not swing around.
    const target = controls.current?.getTarget(new Vector3()) ?? new Vector3();
    const direction: [number, number, number] = [
      camera.position.x - target.x,
      0,
      camera.position.z - target.z,
    ];
    const pose = poseFor(
      command,
      city,
      direction,
      camera instanceof PerspectiveCamera ? camera.aspect : 16 / 9,
    );
    if (pose) apply(pose, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={2}
      maxDistance={extent * 10}
      maxPolarAngle={Math.PI / 2 - 0.04}
      dollyToCursor
      smoothTime={0.35}
      draggingSmoothTime={0.12}
    />
  );
};
