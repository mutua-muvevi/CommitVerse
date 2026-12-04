'use client';

import type { QualityPreset, TimeOfDay } from '@/engine/core/types';
import type { UiTheme } from '@/stores/visualization-store';
import { CreatorCredit } from '../navigation/CreatorCredit';
import { Label, Panel, SegmentedControl } from '../ui/primitives';

const TIME_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'dusk', label: 'Dusk' },
  { value: 'night', label: 'Night' },
] as const;

const QUALITY_OPTIONS = [
  { value: 'low', label: 'Low', title: 'Simplified geometry, no shadows: for modest hardware' },
  { value: 'medium', label: 'Medium', title: 'Detailed nearby buildings, shadows' },
  { value: 'high', label: 'High', title: 'Full architectural detail, sharp shadows, tree shadows' },
] as const;

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const;

interface SettingsPanelProps {
  timeOfDay: TimeOfDay;
  quality: QualityPreset;
  theme: UiTheme;
  showLabels: boolean;
  onTimeOfDay: (t: TimeOfDay) => void;
  onQuality: (q: QualityPreset) => void;
  onTheme: (t: UiTheme) => void;
  onShowLabels: (show: boolean) => void;
}

export const SettingsPanel = (props: SettingsPanelProps) => (
  <Panel className="w-[min(16rem,calc(100vw-1rem))] space-y-3 p-3">
    <div className="space-y-1.5">
      <Label>Lighting</Label>
      <SegmentedControl
        label="Time of day"
        options={TIME_OPTIONS}
        value={props.timeOfDay}
        onChange={props.onTimeOfDay}
        size="sm"
      />
    </div>
    <div className="space-y-1.5">
      <Label>Rendering quality</Label>
      <SegmentedControl
        label="Rendering quality"
        options={QUALITY_OPTIONS}
        value={props.quality}
        onChange={props.onQuality}
        size="sm"
      />
    </div>
    <div className="space-y-1.5">
      <Label>Interface</Label>
      <div className="flex items-center justify-between gap-2">
        <SegmentedControl
          label="Theme"
          options={THEME_OPTIONS}
          value={props.theme}
          onChange={props.onTheme}
          size="sm"
        />
        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={props.showLabels}
            onChange={(e) => props.onShowLabels(e.target.checked)}
            className="accent-amber-400"
          />
          Labels
        </label>
      </div>
    </div>
    <div className="border-t border-black/5 pt-2 text-xs lg:hidden dark:border-white/10">
      <CreatorCredit />
    </div>
  </Panel>
);
