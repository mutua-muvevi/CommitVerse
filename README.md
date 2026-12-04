<div align="center">

# CommitVerse

**Your code. Your city. Your legacy.**

An open-source 3D visualisation that turns a developer's GitHub history into a
procedurally generated city: repositories become skyscrapers, technologies
become districts, and recent work lights up the windows.

Created by **[Joseph Muvevi](https://github.com/mutua-muvevi)**

![Repository Skyline at dusk](docs/screenshots/repository-skyline-dusk.png)

</div>

## Try it

Open the app, type any GitHub username and press **Build my city**. You can
also go straight to `/u/<username>` (repositories) or `/u/<username>/daily`
(daily skyline). No sign-in is needed for public data.

<div align="center">

![Joseph Muvevi's GitHub as a city](docs/screenshots/joseph-muvevi-repositories.png)
_The creator's own GitHub: [github.com/mutua-muvevi](https://github.com/mutua-muvevi) as a Repository Skyline._

![Joseph Muvevi's daily skyline](docs/screenshots/joseph-muvevi-daily.png)
_The same profile as a Daily Skyline: every block is a month, every lot a day._

</div>

## What it does

| Mode                           | Concept                                                                 | Status        |
| ------------------------------ | ----------------------------------------------------------------------- | ------------- |
| **Repository Skyline**         | One repository = one skyscraper, grouped into technology districts      | ✅ Working    |
| **Daily Contribution Skyline** | One day = one lot; months are city blocks, weeks run Monday → Sunday    | ✅ Working    |
| GitHub username lookup         | Visualise any public profile without signing in                         | ✅ Working    |
| **Developer Universe**         | Developer → repository → day → commits                                  | 🗓 Milestone 5 |
| Temporary GitHub sign-in       | Include private repositories, no permanent account                      | 🗓 Milestone 6 |
| **Repository City**            | A repository's directories become districts, its files become buildings | 🗓 Milestone 7 |
| Time machine                   | Play back your history and watch the city grow                          | 🗓 Milestone 8 |

### Repository Skyline

- Height from commits on the default branch (log-scaled and bounded), footprint
  from repository size, window lights from how recently it was pushed,
  detailing from language and topic variety. Districts by technology or by
  recency. Forks are left out; at most 200 repositories (most recently pushed) are loaded.

### Daily Contribution Skyline

- Each month is a city block laid out like a wall calendar: columns are weeks,
  rows run Monday → Sunday, and months follow each other six to a street.
- **Days without activity stay flat lawn.** One contribution builds a small
  building; busy days become skyscrapers, all on one scale for the chosen range.
- Three metrics, kept separate: **contributions** (GitHub's calendar count),
  **commits** (per-repository commit counts) and **weighted**
  (3 × commits + 2 × PRs + issues + reviews).
- Ranges: last 12 months, all history (up to 5 years), any year, any month or a
  custom range. Click a day for its breakdown, repositories and a link to that
  day's activity on GitHub.

### Under the hood

- **Procedural architecture:** eight building families (glass curtain-wall towers,
  tapered, twisting, stepped art-deco, curved towers with observation decks,
  commercial blocks, residential high-rises with balconies, podium towers with
  roof gardens) with spires, antennas, helipads, crown lighting, rooftop plant
  and entrance canopies. Every building is unique but deterministic: the same
  data always builds the same city.
- **A real city plan:** streets, avenues, intersections with zebra crossings,
  sidewalks, street lamps, street trees, parks with ponds and fountains, garden
  squares and a waterfront island.
- **Explore:** orbit / pan / zoom, WASD + Q/E, aerial, isometric, street-level and
  inspection cameras, hover labels, click to inspect, double-click to fly to a
  building, district filtering, day / dusk / night.
- **Honest data:** nothing is invented. Unavailable metrics are shown as
  unavailable, and sample data is clearly labelled.
- **Light and fast:** no image, model or HDR downloads (textures and reflections
  are generated on the fly), the 3D engine loads after the page shell, chunks
  render in one draw call per material with two levels of detail, shadows are
  rendered only when the scene changes, and quality drops automatically on
  slow GPUs. GitHub responses are cached on the server for an hour.

## Quick start

Requirements: Node.js ≥ 20.9 and Yarn 1.x.

```bash
git clone https://github.com/mutua-muvevi/CommitVerse.git
cd CommitVerse
yarn install
yarn dev
```

Open http://localhost:3000. The sample cities work straight away.

### Enable GitHub username lookup

1. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)
   with **Repository access → Public repositories (read-only)** and no other
   permissions. (A classic token with no scopes also works.)
2. Copy `.env.example` to `.env.local` and set `GITHUB_TOKEN=` to that token.
3. Restart `yarn dev` and enter any username.

The token is used only on the server and never sent to the browser.
CommitVerse only requests public data.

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

| Variable       | Required   | Purpose                                                        |
| -------------- | ---------- | -------------------------------------------------------------- |
| `GITHUB_TOKEN` | for lookup | Server-side token for reading public GitHub data (GraphQL API) |
| `DATABASE_URL` | no         | Reserved for the upcoming caching / session database           |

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
│   ├── github/             server-only GraphQL client, cached loaders, normalisation
│   ├── repository-skyline/ repositories → districts and towers
│   └── daily-skyline/      days → calendar blocks, metrics, statistics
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
