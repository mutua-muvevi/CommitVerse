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

### 9. Two layout strategies

`CityInput.layout` selects how lots are found:

- `districts` (Repository Skyline): districts are shelf-packed on a regular
  80 m grid, tallest buildings at district centres.
- `slots` (Daily Skyline): the data layer names a block, column and row for
  every entity. Blocks of the same band sit side by side along a street; bands
  are stacked along avenues; shorter bands end in a park. The daily feature
  maps months to blocks (Monday-start week columns × weekday rows), six months
  per band. Entities with zero magnitude get a lawn lot instead of a building.

### 10. GitHub data

`src/features/github` is the only code that talks to GitHub, and it is
server-only (`import 'server-only'`).

- GraphQL with a server token (`GITHUB_TOKEN`). Repositories are requested with
  `privacy: PUBLIC`, forks excluded, 50 per page up to 200.
- Contributions are fetched in windows of at most 90 days, four at a time. A
  window that short never needs nested pagination of per-repository daily
  commit lists. Private repositories in the response are skipped. If a
  PR / issue / review list is truncated, that field becomes `null` (unknown)
  for the window's days instead of being under-counted.
- Responses are validated with Zod, normalised by pure functions (unit-tested
  with fixtures) and cached with `'use cache'` + `cacheLife('hours')`. Failures
  are returned as values and cached for seconds only.
- Pages under `/u/[login]` render a static shell immediately and stream the
  city in when the data arrives.

### 11. Bundle

The 3D engine is a lazy chunk (~270 KB gzipped, mostly three.js). drei's
`<Environment>` was replaced by `ProceduralEnvironment` (a gradient sky dome
rendered once through `PMREMGenerator`), which removed the HDR / EXR / gain-map
loaders from the bundle.

### 12. Private repositories: temporary GitHub App sessions

- **Why a GitHub App:** a classic OAuth App can only read private repositories
  through the `repo` scope, which also grants write access to all of them. A
  GitHub App declares read-only _Contents_ and _Metadata_, and the user picks
  which repositories it can see.
- **Flow:** `/connect` explains what is shared, then `/api/auth/github/start`
  sets a one-time `state` (encrypted cookie, 10 minutes) and sends the user to
  GitHub (install or authorise). `/api/auth/github/callback` checks `state` in
  constant time, exchanges the code, reads the login and sets the session.
- **Session:** `{ token, login, expiresAt }` sealed with AES-256-GCM (key derived
  from `SESSION_SECRET`) in an httpOnly, SameSite=Lax, Secure-in-production
  cookie that expires with the token (8 hours or less). No database, no refresh
  token, nothing stored on the server. Tampered or foreign cookies fail to decrypt.
- **Data:** `/me` and `/me/daily` call `connection()` (always per request), use
  the user's token and are never cached. Public loaders still pass
  `privacy: PUBLIC` and additionally drop any `isPrivate` repository.
- **Disconnect:** a POST (so it can't be triggered by a cross-site link) that
  revokes the token through `DELETE /applications/{client_id}/token` and clears
  the cookies.
- **Post-login redirects** accept same-site paths only.

### 13. Responsive layout

The shell adapts by breakpoint: on phones the mode controls move behind an
_Options_ sheet, details open as a bottom sheet, the legend starts collapsed,
the camera bar is compact, and overview cameras pull back on portrait screens
(`portraitFactor`). Touch gestures go to the 3D camera (`touch-action: none`).
Phones, touch devices and machines with four or fewer cores start on the low
preset.

## Not built yet

The database layer, the combined universe, the repository (file-level) city and the
historical time machine are planned. See the roadmap in the README.
