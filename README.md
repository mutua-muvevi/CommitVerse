<div align="center">

# CommitVerse

**Your code. Your city. Your legacy.**

An open-source 3D visualisation that turns a developer's GitHub history into a
procedurally generated city: repositories become skyscrapers, technologies
become districts, and recent work lights up the windows.

Created by **[Joseph Muvevi](https://github.com/mutua-muvevi)**

![Repository Skyline at dusk](docs/screenshots/repository-skyline-dusk.png)

</div>

## What it does

| Mode                           | Concept                                                                 | Status                   |
| ------------------------------ | ----------------------------------------------------------------------- | ------------------------ |
| **Repository Skyline**         | One repository = one skyscraper, grouped into technology districts      | ✅ Working (sample data) |
| **Daily Contribution Skyline** | One calendar day = one lot; days without activity stay flat ground      | 🚧 Milestone 4           |
| **Developer Universe**         | Developer → repository → day → commits                                  | 🗓 Milestone 5            |
| **Repository City**            | A repository's directories become districts, its files become buildings | 🗓 Milestone 7            |
| GitHub username lookup         | Visualise any public profile without signing in                         | 🗓 Milestone 6            |
| Temporary GitHub sign-in       | Include private repositories, no permanent account                      | 🗓 Milestone 6            |

### In the Repository Skyline today

- **Procedural architecture:** eight building families (glass curtain-wall towers,
  tapered, twisting, stepped art-deco, curved towers with observation decks,
  commercial blocks, residential high-rises with balconies, podium towers with
  roof gardens), plus spires, antennas, helipads, crown lighting, rooftop plant
  and entrance canopies. Every building is unique but deterministic: the same
  data always builds the same city.
- **A real city plan:** street grid with intersections and zebra crossings,
  sidewalks, street lamps, street trees, parks with ponds and fountains, garden
  squares, technology districts and a waterfront island.
- **Data → architecture:** height from commits (log-scaled and bounded), footprint
  from repository size, window lights from how recently it was pushed, detailing
  from language and topic variety. Nothing is invented: unavailable metrics are
  shown as unavailable.
- **Explore:** orbit / pan / zoom, WASD + Q/E, aerial, isometric, street-level and
  building-inspection cameras, hover labels, click to inspect, double-click to fly
  to a building, district filtering, technology or activity grouping.
- **Lighting:** day, dusk and night, with image-based reflections generated on
  the fly (no HDR downloads).
- **Performance:** whole chunks of the city render in one draw call per material,
  with two levels of detail, instanced trees and lamps, shadow maps rendered
  only when the scene changes, low / medium / high presets and automatic
  quality fallback. It reaches 60 fps on the medium preset on a GeForce GT 710.

![Repository Skyline by day](docs/screenshots/repository-skyline-day.png)

## Quick start

Requirements: Node.js ≥ 20.9 and Yarn 1.x.

```bash
git clone https://github.com/mutua-muvevi/CommitVerse.git
cd CommitVerse
yarn install
yarn dev
```

Open http://localhost:3000 and choose **Explore the sample city**.

### Scripts

| Command         | What it does                   |
| --------------- | ------------------------------ |
| `yarn dev`      | Development server             |
| `yarn build`    | Production build               |
| `yarn check`    | Typecheck, lint and unit tests |
| `yarn test`     | Unit tests (Vitest)            |
| `yarn test:e2e` | Browser tests (Playwright)     |
| `yarn format`   | Prettier                       |

### Environment variables

Copy `.env.example` to `.env.local`. Nothing is required to explore the sample
city. See the file for the variables used by upcoming GitHub features.

## Architecture

```
src/
├── app/                    Next.js App Router pages
├── components/             UI overlays (panels, navigation, primitives)
├── engine/                 3D city engine: independent of GitHub
│   ├── core/               types, seeded RNG, the <CityScene> canvas
│   ├── generation/         data → city model: scaling, layout, districts, environment
│   ├── architecture/       procedural building families, batching, LOD
│   ├── materials/          procedural textures and shader-extended materials
│   ├── buildings/ roads/ terrain/ lighting/ camera/ districts/   renderers
├── features/               data providers → normalised CityInput
│   └── repository-skyline/
├── stores/                 Zustand state
└── types/                  Zod schemas for provider-agnostic data
```

The engine takes a normalised `CityInput` and returns a `CityModel`, so GitLab,
Bitbucket or local Git can be added without touching the 3D code. Read
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design decisions.

## Contributing

Pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[SECURITY.md](SECURITY.md) first.

## Credits

CommitVerse was created by **Joseph Muvevi**
([@mutua-muvevi](https://github.com/mutua-muvevi)). If you fork it, please keep
the credit and the licence notice.

## Licence

[MIT](LICENSE) © 2026 Joseph Muvevi
