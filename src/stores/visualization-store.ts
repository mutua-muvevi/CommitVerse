import { create } from 'zustand';
import type { CameraCommand, CameraPreset } from '@/engine/camera/presets';
import type { QualityPreset, TimeOfDay } from '@/engine/core/types';
import type { DailyMetric } from '@/features/daily-skyline/metrics';
import type { DateRange } from '@/features/daily-skyline/to-city-input';
import type { Grouping } from '@/features/repository-skyline/districts';

export type UiTheme = 'dark' | 'light';

interface VisualizationState {
  quality: QualityPreset;
  timeOfDay: TimeOfDay;
  grouping: Grouping;
  theme: UiTheme;
  showLabels: boolean;
  /** Entity ids, so selection survives regrouping (building indices do not). */
  selectedId: string | null;
  hoveredId: string | null;
  hiddenDistricts: ReadonlySet<string>;
  cameraCommand: CameraCommand | null;
  dailyMetric: DailyMetric;
  /** null = the default range (the most recent year of data). */
  dailyRange: DateRange | null;

  setQuality: (quality: QualityPreset) => void;
  setTimeOfDay: (time: TimeOfDay) => void;
  setGrouping: (grouping: Grouping) => void;
  setTheme: (theme: UiTheme) => void;
  setShowLabels: (show: boolean) => void;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  toggleDistrict: (key: string) => void;
  showAllDistricts: () => void;
  requestCamera: (preset: CameraPreset, buildingIndex?: number) => void;
  setDailyMetric: (metric: DailyMetric) => void;
  setDailyRange: (range: DateRange | null) => void;
  /** Clears selection and filters when a different city is shown. */
  resetView: () => void;
}

let cameraNonce = 0;

export const useVisualizationStore = create<VisualizationState>()((set) => ({
  quality: 'medium',
  timeOfDay: 'dusk',
  grouping: 'technology',
  theme: 'dark',
  showLabels: true,
  selectedId: null,
  hoveredId: null,
  hiddenDistricts: new Set(),
  cameraCommand: null,
  dailyMetric: 'contributions',
  dailyRange: null,

  setQuality: (quality) => set({ quality }),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setGrouping: (grouping) => set({ grouping, hiddenDistricts: new Set(), hoveredId: null }),
  setTheme: (theme) => set({ theme }),
  setShowLabels: (showLabels) => set({ showLabels }),
  select: (selectedId) => set({ selectedId }),
  hover: (hoveredId) => set((s) => (s.hoveredId === hoveredId ? s : { hoveredId })),
  toggleDistrict: (key) =>
    set((s) => {
      const next = new Set(s.hiddenDistricts);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { hiddenDistricts: next };
    }),
  showAllDistricts: () => set({ hiddenDistricts: new Set() }),
  requestCamera: (preset, buildingIndex) =>
    set({ cameraCommand: { preset, buildingIndex, nonce: ++cameraNonce } }),
  setDailyMetric: (dailyMetric) => set({ dailyMetric }),
  setDailyRange: (dailyRange) => set({ dailyRange, selectedId: null, hoveredId: null }),
  resetView: () => set({ selectedId: null, hoveredId: null, hiddenDistricts: new Set() }),
}));
