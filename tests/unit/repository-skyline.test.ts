import { describe, expect, it } from 'vitest';
import { generateCity } from '@/engine/generation/generate-city';
import { activityDistrictFor, technologyDistrictFor } from '@/features/repository-skyline/districts';
import { createSampleDataset } from '@/features/repository-skyline/sample-data';
import { repositoriesToCityInput, repositoryMetrics } from '@/features/repository-skyline/to-city-input';
import { DeveloperDatasetSchema, type RepositorySummary } from '@/types/repository';

const repo = (overrides: Partial<RepositorySummary> = {}): RepositorySummary => ({
  id: 'r1',
  name: 'r1',
  owner: 'someone',
  description: null,
  url: null,
  primaryLanguage: 'TypeScript',
  languages: [{ name: 'TypeScript', bytes: 1000, color: null }],
  topics: [],
  stars: 0,
  forks: 0,
  openIssues: 0,
  openPullRequests: 0,
  totalCommits: 10,
  sizeKb: 100,
  visibility: 'public',
  isFork: false,
  isArchived: false,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  pushedAt: '2026-11-01T00:00:00.000Z',
  recentWeeklyCommits: null,
  ...overrides,
});

describe('sample dataset', () => {
  it('is valid against the schema and deterministic', () => {
    const a = createSampleDataset();
    expect(DeveloperDatasetSchema.safeParse(a).success).toBe(true);
    expect(a).toEqual(createSampleDataset());
  });

  it('is clearly marked as sample data with no GitHub links', () => {
    const data = createSampleDataset();
    expect(data.source).toBe('sample');
    expect(data.repositories.every((r) => r.url === null)).toBe(true);
  });

  it('generates a full city', () => {
    const { input } = repositoriesToCityInput(createSampleDataset(), 'technology');
    const city = generateCity(input);
    expect(city.buildings).toHaveLength(input.entities.length);
    expect(city.districts.length).toBeGreaterThanOrEqual(5);
    expect(new Set(city.buildings.map((b) => b.family)).size).toBeGreaterThanOrEqual(6);
  });
});

describe('repository mapping', () => {
  const reference = new Date('2026-11-30T00:00:00.000Z');

  it('maps languages to technology districts', () => {
    expect(technologyDistrictFor(repo({ primaryLanguage: 'Rust' }))).toBe('systems');
    expect(technologyDistrictFor(repo({ primaryLanguage: 'Python' }))).toBe('python-ai');
    expect(technologyDistrictFor(repo({ primaryLanguage: null }))).toBe('other');
    expect(technologyDistrictFor(repo({ primaryLanguage: 'COBOL' }))).toBe('other');
  });

  it('maps push dates to activity districts', () => {
    expect(activityDistrictFor(repo({ pushedAt: '2026-11-20T00:00:00.000Z' }), reference)).toBe(
      'active-month',
    );
    expect(activityDistrictFor(repo({ pushedAt: '2026-03-01T00:00:00.000Z' }), reference)).toBe(
      'active-year',
    );
    expect(activityDistrictFor(repo({ pushedAt: '2023-03-01T00:00:00.000Z' }), reference)).toBe('dormant');
    expect(activityDistrictFor(repo({ pushedAt: null }), reference)).toBe('never-pushed');
  });

  it('measures recency against the fetch time, not the current clock', () => {
    const m = repositoryMetrics(repo({ pushedAt: '2026-11-30T00:00:00.000Z' }), reference);
    expect(m.daysSincePush).toBe(0);
    expect(m.activity).toBe(1);
  });

  it('reports an unavailable commit count instead of estimating it', () => {
    const m = repositoryMetrics(repo({ totalCommits: null }), reference);
    expect(m.heightBasis).toBe('unavailable');
  });

  it('switches groupings without changing the set of buildings', () => {
    const data = createSampleDataset();
    const byTech = generateCity(repositoriesToCityInput(data, 'technology').input);
    const byActivity = generateCity(repositoriesToCityInput(data, 'activity').input);
    expect(byTech.buildings.map((b) => b.id).sort()).toEqual(byActivity.buildings.map((b) => b.id).sort());
  });
});
