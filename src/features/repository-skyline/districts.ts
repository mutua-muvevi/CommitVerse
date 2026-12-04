import type { ArchitecturalFamily, DistrictInput } from '@/engine/core/types';
import type { RepositorySummary } from '@/types/repository';

/**
 * How repositories are grouped into districts.
 *
 * - technology: by primary language family (the default)
 * - activity:   by how recently the repository was pushed to
 */
export const GROUPINGS = ['technology', 'activity'] as const;
export type Grouping = (typeof GROUPINGS)[number];

export interface DistrictDefinition extends DistrictInput {
  /** Architectural character of the district (a preference, not a rule). */
  preferredFamilies: readonly ArchitecturalFamily[];
}

export const TECHNOLOGY_DISTRICTS: readonly DistrictDefinition[] = [
  {
    key: 'web',
    label: 'JavaScript & TypeScript',
    color: '#f2c94c',
    preferredFamilies: ['glass-tower', 'twisting', 'podium-tower'],
  },
  {
    key: 'python-ai',
    label: 'Python & AI',
    color: '#56ccf2',
    preferredFamilies: ['curved', 'tapered', 'glass-tower'],
  },
  {
    key: 'systems',
    label: 'Systems programming',
    color: '#eb5757',
    preferredFamilies: ['stepped', 'commercial', 'tapered'],
  },
  {
    key: 'mobile',
    label: 'Mobile development',
    color: '#6fcf97',
    preferredFamilies: ['residential', 'curved', 'podium-tower'],
  },
  {
    key: 'creative',
    label: 'Creative technologies',
    color: '#bb6bd9',
    preferredFamilies: ['twisting', 'curved', 'podium-tower'],
  },
  {
    key: 'other',
    label: 'Other technologies',
    color: '#a0aec0',
    preferredFamilies: ['commercial', 'residential', 'stepped'],
  },
];

const LANGUAGE_TO_DISTRICT: Record<string, string> = {
  JavaScript: 'web',
  TypeScript: 'web',
  HTML: 'web',
  CSS: 'web',
  SCSS: 'web',
  Vue: 'web',
  Svelte: 'web',
  Astro: 'web',
  Python: 'python-ai',
  'Jupyter Notebook': 'python-ai',
  R: 'python-ai',
  Julia: 'python-ai',
  Rust: 'systems',
  C: 'systems',
  'C++': 'systems',
  Go: 'systems',
  Zig: 'systems',
  Assembly: 'systems',
  Kotlin: 'mobile',
  Swift: 'mobile',
  Dart: 'mobile',
  'Objective-C': 'mobile',
  GLSL: 'creative',
  HLSL: 'creative',
  GDScript: 'creative',
  Processing: 'creative',
  ShaderLab: 'creative',
};

export const technologyDistrictFor = (repo: RepositorySummary): string =>
  (repo.primaryLanguage && LANGUAGE_TO_DISTRICT[repo.primaryLanguage]) || 'other';

export const ACTIVITY_DISTRICTS: readonly DistrictDefinition[] = [
  {
    key: 'active-month',
    label: 'Active in the last 30 days',
    color: '#6fcf97',
    preferredFamilies: ['glass-tower', 'twisting', 'curved'],
  },
  {
    key: 'active-year',
    label: 'Active in the last year',
    color: '#56ccf2',
    preferredFamilies: ['tapered', 'podium-tower', 'glass-tower'],
  },
  {
    key: 'dormant',
    label: 'Dormant for over a year',
    color: '#a0aec0',
    preferredFamilies: ['stepped', 'commercial', 'residential'],
  },
  {
    key: 'never-pushed',
    label: 'No push date reported',
    color: '#6b7280',
    preferredFamilies: ['commercial'],
  },
];

const DAY_MS = 86_400_000;

export const activityDistrictFor = (repo: RepositorySummary, referenceDate: Date): string => {
  if (!repo.pushedAt) return 'never-pushed';
  const days = (referenceDate.getTime() - new Date(repo.pushedAt).getTime()) / DAY_MS;
  if (days <= 30) return 'active-month';
  if (days <= 365) return 'active-year';
  return 'dormant';
};

export const districtsFor = (grouping: Grouping): readonly DistrictDefinition[] =>
  grouping === 'technology' ? TECHNOLOGY_DISTRICTS : ACTIVITY_DISTRICTS;
