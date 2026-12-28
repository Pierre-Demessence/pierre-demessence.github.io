# AGENTS.md

Personal site of Pierre Demessence, a static Astro site, and the prototypes of the one that will replace it.

## Commands

- Dev server: `npm run dev`
- Prototypes: `npx vite prototypes`, on port 4390
- Type check: `npm run check`
- Build: `npm run build`, into `dist/`
- Tests: `npm run test`, next to the code they test as `*.test.ts`
- Lint: `npm run lint`, and `npm run lint:fix`. It does not cover `.astro` files or `prototypes/`.
- Look at the page in a real browser after a visual change.

**The site is published by hand:** the workflow `.github/workflows/deploy.yml` runs only when started from GitHub, and publishes what is on `master`. A push publishes nothing.

## Layout

- `src/data/`: projects, jobs, profiles and tools. Adding one is an edit here only.
- `src/pages/`: `index`, `projects`, `resume`, `uses` (not in the menu), `404`.
- `src/components/`, `src/layouts/`, `src/styles/global.css`: the shared parts and the theme's colours.
- `prototypes/`: pages outside the Astro build, never published. `a-*.html` with `a/` is the direction chosen for the next site, where the page is secretly a game. `b-zoom.html` and `c-object.html` are the two that were not chosen.

## Docs map

- `docs/plans/new-site.md`: the plan of the next site.
- `docs/backlog.md`: everything not done.
- `docs/decisions.md`: choices that look odd without their reason.
- `docs/assets.md`: where the fonts and the generated visuals come from.

## Invariants

- Never show the owner's initials: they are an insult in French.
