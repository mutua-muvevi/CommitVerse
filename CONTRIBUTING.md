# Contributing to CommitVerse

Thanks for helping build CommitVerse, created by
[Joseph Muvevi](https://github.com/mutua-muvevi). Contributions of every size are welcome.

## Getting started

```bash
yarn install
yarn dev          # http://localhost:3000
yarn check        # typecheck + lint + unit tests
yarn test:e2e     # browser smoke tests (Playwright; PW_CHANNEL=chrome to use installed Chrome)
```

## Ground rules

- TypeScript everywhere; prefer arrow functions.
- Yarn is the package manager. Drizzle ORM (not Prisma) for the database.
- **The 3D engine (`src/engine`) must stay independent of GitHub.** It takes a
  normalised `CityInput` and returns a `CityModel`. Provider code lives in
  `src/features/*`.
- Keep business logic out of React components; calculations must be testable
  and tested (`tests/unit`).
- Never fabricate statistics. Unavailable data is `null` and shown as unavailable.
- Generation must be deterministic: no `Math.random()` in the engine; use
  `createRng` from `src/engine/core/random.ts`.
- GitHub tokens never reach client code.

## Adding a building family

1. Write a `FamilyGenerator` in `src/engine/architecture/families/`.
2. Register it in `FAMILY_GENERATORS` and `FAMILY_LABELS`, and add it to
   `ARCHITECTURAL_FAMILIES` and the height classes in `architecture-selection.ts`.
3. `yarn test`: the architecture suite automatically checks every family
   (valid geometry, stays in its lot, reaches its height, LOD, determinism).

## Pull requests

Keep PRs focused, describe what changed and why, and include screenshots for
visual changes. Run `yarn check` before opening one.
