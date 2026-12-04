import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');

/** Frosted floating panel used by every overlay on top of the 3D viewport. */
export const Panel = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cx(
      'pointer-events-auto rounded-2xl border shadow-2xl backdrop-blur-xl',
      'border-black/10 bg-white/80 text-zinc-900 shadow-black/10',
      'dark:border-white/10 dark:bg-zinc-950/70 dark:text-zinc-100 dark:shadow-black/40',
      className,
    )}
    {...props}
  />
);

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="inline-flex rounded-xl bg-black/5 p-0.5 dark:bg-white/5"
  >
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={active}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={cx(
            'rounded-[10px] font-medium transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            active
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/15 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
          )}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);

export const Button = ({
  className,
  variant = 'ghost',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'ghost' | 'primary' | 'outline' }) => (
  <button
    type="button"
    className={cx(
      'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors',
      'disabled:cursor-not-allowed disabled:opacity-40',
      variant === 'primary' &&
        'bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200',
      variant === 'outline' &&
        'border border-black/10 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10',
      variant === 'ghost' &&
        'text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white',
      className,
    )}
    {...props}
  />
);

export const Badge = ({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'amber';
}) => (
  <span
    className={cx(
      'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase',
      tone === 'amber'
        ? 'bg-amber-400/15 text-amber-700 dark:text-amber-300'
        : 'bg-black/5 text-zinc-600 dark:bg-white/10 dark:text-zinc-300',
    )}
  >
    {children}
  </span>
);

export const Label = ({ children }: { children: ReactNode }) => (
  <div className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
    {children}
  </div>
);
