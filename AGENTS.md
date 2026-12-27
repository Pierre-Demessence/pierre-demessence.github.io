# AGENTS.md

Personal site of Pierre Demessence, a static Astro site, and the prototypes of the one that will replace it.

## Commands

- Dev server: `npm run dev`
- Prototypes: `npx vite prototypes`, on port 4390
- Type check: `npm run check`
- Build: `npm run build`, into `dist/`
- There are no tests and no linter. Look at the page in a real browser after a visual change.

**A push to `master` publishes the site** (`.github/workflows/deploy.yml`).

## Layout

- `src/data/`: projects, jobs and tools. Adding one is an edit here only.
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
