'use client';

import type { CameraPreset } from '@/engine/camera/presets';
import { Button, Panel } from '../ui/primitives';

const VIEWS: ReadonlyArray<{ preset: CameraPreset; label: string; short: string; title: string }> = [
  { preset: 'aerial', label: 'Aerial', short: 'Aerial', title: 'Overview of the whole city' },
  { preset: 'isometric', label: 'Isometric', short: 'Iso', title: 'Isometric-style telephoto view' },
  { preset: 'street', label: 'Street', short: 'Street', title: 'Eye level at the foot of the tallest tower' },
  { preset: 'inspect', label: 'Inspect', short: 'Inspect', title: 'Orbit the selected building' },
];

export const CameraBar = ({
  canInspect,
  onView,
}: {
  canInspect: boolean;
  onView: (preset: CameraPreset) => void;
}) => (
  <Panel className="flex flex-col items-center gap-1 px-2 py-1.5">
    <div className="flex items-center gap-0.5">
      {VIEWS.map((v) => (
        <Button
          key={v.preset}
          className="px-2 text-xs sm:px-3 sm:text-sm"
          title={v.preset === 'inspect' && !canInspect ? 'Select a building first' : v.title}
          disabled={v.preset === 'inspect' && !canInspect}
          onClick={() => onView(v.preset)}
        >
          <span className="sm:hidden">{v.short}</span>
          <span className="max-sm:hidden">{v.label}</span>
        </Button>
      ))}
    </div>
    <p className="hidden px-2 pb-0.5 text-[11px] text-zinc-500 md:block dark:text-zinc-400">
      Drag to orbit · Right-drag to pan · Scroll to zoom · WASD to move · Q/E to rotate · Double-click to
      inspect
    </p>
  </Panel>
);
