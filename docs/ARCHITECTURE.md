# CommitVerse architecture

CommitVerse was created by [Joseph Muvevi](https://github.com/mutua-muvevi).
This document records how it is built and why.

## Data flow

```
provider data (GitHub, sample data, …)
   │  src/features/<mode>/…          validate (Zod) + normalise
   ▼
CityInput  { seed, districts[], entities[] }      ← engine boundary
   │  src/engine/generation/generateCity()        pure, deterministic, unit-tested
   ▼
CityModel  { blocks, roads, parks, trees, lamps, districts, buildings[] }
   │  src/engine/architecture/buildCityChunks()   procedural geometry, batched
   ▼
<CityScene>  React Three Fiber renderer
```

The engine never imports anything from `src/features` or knows about GitHub.
Each visualisation mode is a mapping from provider data to `CityInput`:

| Mode               | Entity       | magnitude → height | scale → footprint | activity → lights |
| ------------------ | ------------ | ------------------ | ----------------- | ----------------- |
| Repository Skyline | repository   | commits            | repository size   | push recency      |
| Daily Skyline      | calendar day | chosen metric      | constant          | –                 |

## Decisions

### 1. Deterministic generation

Every random choice comes from `createRng(seed)` (Mulberry32 seeded with
FNV-1a). Each building's seed is `hash(citySeed | entityId)`, so adding a
repository does not reshuffle the others' architecture. The engine never calls
`Math.random()`; the tests check that two runs produce identical models.

### 2. Bounded, log-scaled dimensions

`scaleHeight` log-normalises against the dataset maximum, applies a curve
(exponent 2) to separate the skyline, and clamps to `[minHeight, maxHeight]`
(14–260 m). With `zeroIsFlat`, zero activity yields height 0, meaning no
building at all. This is the rule the daily skyline relies on.

### 3. Grid city with district packing

Blocks are 64 m squares on an 80 m pitch (16 m roads). Districts get a
near-square rectangle of blocks, shelf-packed into one grid; the tallest
buildings take the most central blocks of their district. Landmarks (top ~8 %,
at least 55 % of the max height) get a whole block with a plaza; other
buildings share a block four to a block. Unclaimed cells become parks and garden
squares. Because every footprint lies inside a lot inside a block, overlaps
with roads or other buildings are impossible by construction, and the tests
verify it anyway.

### 4. Procedural architecture

`GeometryBuilder` writes triangles straight into per-material arrays in world
space. Families are small functions that combine primitives (`walls`, `loft`,
`cap`, `box`, `cone`) and shared rooftop details. Facade UVs are measured in
bays and floors, so procedural facade textures line up with floor slabs on
every building. Each building gets a random facade offset so lit-window
patterns differ.

### 5. Batching, picking and highlighting

Buildings are grouped into spatial chunks (3 × 3 blocks). Each chunk has one
merged geometry per material and per level of detail: about 30 draw calls for
the sample city. Each vertex carries `aMeta = (buildingIndex, activity,
districtIndex)`. A small shader extension (shared uniforms) uses it to:

- highlight the hovered or selected building,
- ghost districts that are filtered out,
- scale night-time window glow by recent activity.

Picking raycasts the low-detail geometry through an invisible material (no draw
call) and reads the building index from the hit triangle.

### 6. Rendering budget

- Instanced meshes for trees and street lamps.
- Two levels of detail per chunk, switched by camera distance.
- Shadow maps are rendered on demand (`shadowMap.autoUpdate = false`): the sun
  is static, so shadows only refresh when the scene or an LOD changes. On a
  GeForce GT 710 this took the medium preset from ~12 to 60 fps.
- `PerformanceMonitor` lowers the pixel ratio when the frame rate drops, and
  falls back to a lower preset if that is not enough. A lost WebGL context
  (out of video memory) recreates the canvas one preset lower.
- Textures are drawn on canvases at start-up, so there are no image downloads.
- Labels are canvas sprites, not DOM overlays.

### 7. UI and state

Zustand holds UI state (quality, time of day, grouping, selection by entity id,
district filter, camera commands). The 3D canvas is loaded with
`next/dynamic({ ssr: false })` so the page shell renders instantly.

### 8. Lint exception

`react-hooks/immutability` is disabled for `src/engine/**/*.tsx` only: React
Three Fiber mutates three.js objects inside effects and frame loops by design.

## Not built yet

GitHub integration, temporary authorisation, the database layer, the daily
skyline, the combined universe, the repository (file-level) city and the
historical time machine are planned. See the roadmap in the README.
