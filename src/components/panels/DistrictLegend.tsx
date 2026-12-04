'use client';

import type { DistrictModel } from '@/engine/core/types';
import { Button, Label, Panel } from '../ui/primitives';

interface DistrictLegendProps {
  districts: readonly DistrictModel[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
  onShowAll: () => void;
  onFocus?: (key: string) => void;
}

/** District list doubling as a filter: hidden districts fade to grey in the city. */
export const DistrictLegend = ({ districts, hidden, onToggle, onShowAll }: DistrictLegendProps) => (
  <Panel className="w-[min(16rem,calc(100vw-1rem))] p-3">
    <div className="mb-2 flex items-center justify-between">
      <Label>Districts</Label>
      {hidden.size > 0 && (
        <Button onClick={onShowAll} className="px-2 py-0.5 text-xs">
          Show all
        </Button>
      )}
    </div>
    <ul className="space-y-0.5">
      {districts.map((d) => {
        const isHidden = hidden.has(d.key);
        return (
          <li key={d.key}>
            <button
              type="button"
              onClick={() => onToggle(d.key)}
              aria-pressed={!isHidden}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            >
              <span
                className="size-2.5 shrink-0 rounded-full ring-2 ring-black/5 transition-opacity dark:ring-white/10"
                style={{ background: d.color, opacity: isHidden ? 0.25 : 1 }}
              />
              <span className={isHidden ? 'flex-1 text-zinc-400 line-through' : 'flex-1'}>{d.label}</span>
              <span className="text-xs text-zinc-500 tabular-nums">{d.buildingCount}</span>
            </button>
          </li>
        );
      })}
    </ul>
  </Panel>
);
