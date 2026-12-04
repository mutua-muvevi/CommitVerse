import { createRng } from '@/engine/core/random';
import type { DeveloperDataset, RepositoryLanguage, RepositorySummary } from '@/types/repository';

/**
 * Sample dataset for exploring CommitVerse without connecting GitHub.
 *
 * Everything here is fictional: the developer, the repositories and every
 * statistic are generated deterministically from a fixed seed. The UI labels
 * this data as sample data and never links it to real GitHub pages.
 */

export const SAMPLE_REFERENCE_DATE = '2026-11-30T12:00:00.000Z';
const SAMPLE_OWNER = 'sample-developer';

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  'Jupyter Notebook': '#DA5B0B',
  Rust: '#dea584',
  Go: '#00ADD8',
  C: '#555555',
  'C++': '#f34b7d',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  Dart: '#00B4AB',
  GLSL: '#5686a5',
  GDScript: '#355570',
  Java: '#b07219',
  Ruby: '#701516',
  Shell: '#89e051',
  CSS: '#663399',
  HTML: '#e34c26',
  Svelte: '#ff3e00',
  Elixir: '#6e4a7e',
};

/** [name, primary language, secondary languages, description] */
const SAMPLE_REPOSITORIES: ReadonlyArray<readonly [string, string, readonly string[], string]> = [
  ['atlas-dashboard', 'TypeScript', ['CSS', 'HTML'], 'Realtime operations dashboard with streaming charts.'],
  ['pixel-forge', 'TypeScript', ['GLSL'], 'Browser-based sprite editor with layers and onion skinning.'],
  ['type-safe-router', 'TypeScript', [], 'A tiny, fully typed client-side router.'],
  ['ui-kit', 'TypeScript', ['CSS'], 'Accessible component library with design tokens.'],
  ['markdown-garden', 'TypeScript', ['CSS'], 'Static digital garden generator for markdown notes.'],
  ['api-gateway', 'TypeScript', ['Shell'], 'Edge API gateway with rate limiting and caching.'],
  ['form-wizard', 'JavaScript', ['CSS'], 'Multi-step form builder with validation.'],
  ['portfolio-site', 'JavaScript', ['HTML', 'CSS'], 'Personal portfolio and blog.'],
  ['chat-relay', 'TypeScript', [], 'WebSocket chat relay with presence.'],
  ['budget-buddy', 'TypeScript', ['CSS'], 'Personal finance tracker with envelope budgeting.'],
  ['svelte-weather', 'Svelte', ['TypeScript'], 'Weather app with animated forecasts.'],
  ['cli-scaffold', 'JavaScript', [], 'Project scaffolding CLI with templates.'],
  ['docs-search', 'TypeScript', [], 'Client-side full-text search for documentation sites.'],
  ['kanban-flow', 'TypeScript', ['CSS'], 'Drag-and-drop kanban board with offline sync.'],
  ['neural-notes', 'Python', ['Jupyter Notebook'], 'Experiments with small transformer models.'],
  ['vision-pipeline', 'Python', ['C++'], 'Image preprocessing and augmentation pipeline.'],
  ['data-cleaner', 'Python', [], 'Declarative data cleaning rules for tabular datasets.'],
  ['ml-playground', 'Jupyter Notebook', ['Python'], 'Notebook collection exploring classic ML algorithms.'],
  ['recommender-lab', 'Python', ['Jupyter Notebook'], 'Collaborative filtering experiments.'],
  ['speech-to-notes', 'Python', [], 'Transcribes and summarises voice memos.'],
  ['timeseries-forecast', 'Python', ['Jupyter Notebook'], 'Forecasting toolkit for seasonal data.'],
  ['scraper-kit', 'Python', ['Shell'], 'Polite, rate-limited web scraping toolkit.'],
  ['agent-sandbox', 'Python', ['TypeScript'], 'Sandboxed environment for evaluating agents.'],
  ['geo-insights', 'Python', [], 'Geospatial analysis helpers.'],
  ['rust-raytracer', 'Rust', [], 'Physically based path tracer.'],
  ['tiny-kernel', 'C', ['Assembly'], 'Educational x86-64 hobby kernel.'],
  ['kv-store', 'Rust', [], 'Embedded key-value store with an LSM tree.'],
  ['packet-sniffer', 'Go', [], 'Terminal packet inspector.'],
  ['job-queue', 'Go', ['Shell'], 'Distributed job queue with retries.'],
  ['wasm-image', 'Rust', ['JavaScript'], 'Image filters compiled to WebAssembly.'],
  ['game-engine-core', 'C++', ['GLSL'], 'Entity-component-system game engine core.'],
  ['log-shipper', 'Go', [], 'Lightweight log forwarder.'],
  ['allocator-bench', 'C', [], 'Benchmarks for custom memory allocators.'],
  ['grpc-mesh', 'Go', [], 'Service mesh experiments over gRPC.'],
  ['fit-tracker', 'Kotlin', [], 'Android workout tracker.'],
  ['habit-ios', 'Swift', [], 'iOS habit tracker with widgets.'],
  ['flutter-shop', 'Dart', [], 'Cross-platform shopping app.'],
  ['transit-now', 'Kotlin', ['Java'], 'Live public transit arrivals.'],
  ['recipe-box', 'Swift', [], 'Recipe manager with iCloud sync.'],
  ['ar-measure', 'Swift', [], 'AR tape measure prototype.'],
  ['shader-sketches', 'GLSL', ['JavaScript'], 'Daily fragment shader sketches.'],
  ['generative-poster', 'JavaScript', ['GLSL'], 'Generative poster designs.'],
  ['indie-platformer', 'GDScript', [], 'A small 2D platformer.'],
  ['audio-visualizer', 'TypeScript', ['GLSL'], 'Music visualiser using the Web Audio API.'],
  ['procedural-terrain', 'C++', ['GLSL'], 'GPU procedural terrain generation.'],
  ['dotfiles', 'Shell', [], 'Personal configuration files.'],
  ['blog-engine', 'Ruby', ['HTML'], 'Minimal blog engine.'],
  ['inventory-api', 'Java', [], 'Inventory management REST API.'],
  ['realtime-elixir', 'Elixir', [], 'Phoenix channels experiments.'],
  ['homelab-ansible', 'Shell', [], 'Homelab provisioning playbooks.'],
  ['advent-solutions', 'Python', ['Rust'], 'Advent of Code solutions.'],
  ['css-art', 'CSS', ['HTML'], 'Pure CSS illustrations.'],
  ['leetcode-notes', 'Java', [], 'Algorithm practice notes.'],
  ['legacy-php-site', 'HTML', ['CSS'], 'An old website kept for nostalgia.'],
];

const isoDaysBefore = (reference: Date, days: number): string =>
  new Date(reference.getTime() - Math.round(days * 86_400_000)).toISOString();

const buildRepository = ([
  name,
  primary,
  secondary,
  description,
]: (typeof SAMPLE_REPOSITORIES)[number]): RepositorySummary => {
  const rng = createRng(`commitverse-sample:${name}`);
  const reference = new Date(SAMPLE_REFERENCE_DATE);

  // Heavy-tailed distributions, like real repositories: most are small, a few are large.
  // Skewed towards small projects, with a few very large ones.
  const totalCommits = Math.round(Math.exp(1.2 + 6.9 * Math.pow(rng.next(), 1.5)));
  const ageDays = rng.range(60, 2400);
  const daysSincePush = rng.chance(0.35) ? rng.range(0, 30) : rng.range(30, Math.min(ageDays, 900));
  const recent = Array.from({ length: 12 }, (_, week) => {
    const weekEndsDaysAgo = (11 - week) * 7;
    if (weekEndsDaysAgo + 7 < daysSincePush) return 0;
    return rng.chance(0.75) ? rng.int(0, Math.max(1, Math.round(totalCommits / 60))) : 0;
  });
  if (daysSincePush < 7) recent[11] = Math.max(1, recent[11] ?? 0);

  const bytesPrimary = Math.round(Math.exp(rng.range(8, 14.5)));
  const languages: RepositoryLanguage[] = [
    { name: primary, bytes: bytesPrimary, color: LANGUAGE_COLORS[primary] ?? null },
    ...secondary.map((lang) => ({
      name: lang,
      bytes: Math.round(bytesPrimary * rng.range(0.04, 0.4)),
      color: LANGUAGE_COLORS[lang] ?? null,
    })),
  ];

  const stars = Math.round(Math.exp(rng.range(0, 7)) - 1);

  return {
    id: `sample-${name}`,
    name,
    owner: SAMPLE_OWNER,
    description,
    url: null,
    primaryLanguage: primary,
    languages,
    topics: rng.chance(0.6) ? [primary.toLowerCase().replace(/\s+/g, '-'), 'sample'] : [],
    stars,
    forks: Math.round(stars * rng.range(0.02, 0.25)),
    openIssues: rng.int(0, Math.max(1, Math.round(stars / 15))),
    openPullRequests: rng.int(0, 6),
    totalCommits,
    sizeKb: Math.round(bytesPrimary / 1024 + rng.range(50, 30_000)),
    visibility: 'public',
    isFork: false,
    isArchived: daysSincePush > 700 && rng.chance(0.5),
    createdAt: isoDaysBefore(reference, ageDays),
    updatedAt: isoDaysBefore(reference, Math.max(0, daysSincePush - rng.range(0, 3))),
    pushedAt: isoDaysBefore(reference, daysSincePush),
    recentWeeklyCommits: recent,
  };
};

export const createSampleDataset = (): DeveloperDataset => ({
  source: 'sample',
  login: SAMPLE_OWNER,
  displayName: 'Sample Developer',
  fetchedAt: SAMPLE_REFERENCE_DATE,
  repositories: SAMPLE_REPOSITORIES.map(buildRepository),
});
