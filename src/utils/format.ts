const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en');
const dateFormat = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Formats a count, or "—" when the value is unavailable. */
export const formatCount = (value: number | null | undefined, { compactAbove = 10_000 } = {}): string => {
  if (value === null || value === undefined) return '—';
  return value >= compactAbove ? compact.format(value) : full.format(value);
};

export const formatDate = (iso: string | null | undefined): string =>
  iso ? dateFormat.format(new Date(iso)) : '—';

/** "today", "3 days ago", "2 months ago": relative to an explicit reference date. */
export const formatRelative = (iso: string | null | undefined, reference: string): string => {
  if (!iso) return '—';
  const days = Math.round((new Date(reference).getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30.4);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  const years = Math.round((days / 365) * 10) / 10;
  return `${years} year${years === 1 ? '' : 's'} ago`;
};

export const formatSize = (kb: number): string => {
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
};

export const formatMetres = (metres: number): string => `${Math.round(metres)} m`;
