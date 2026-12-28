# AGENTS.md

Personal site of Pierre Demessence, a static Astro site that is being rebuilt as a page that is secretly a game (`docs/plans/new-site.md`).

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

- `src/data/`: projects, jobs and profiles. Adding one is an edit here only. A project's picture goes in `src/assets/`.
- `src/pages/`: `index`, `resume`, `404`. The addresses of older pages redirect, in `astro.config.ts`.
- `src/components/`, `src/layouts/Page.astro`, `src/styles/`: the shared parts. `base.css` is for every page, `page.css` for the home and lost pages, `resume.css` for the résumé.
- `src/game/`: the character and what he meets.
- `prototypes/`: pages outside the Astro build, never published. `a-*.html` with `a/` is the direction chosen for the site. `b-zoom.html` and `c-object.html` are the two that were not chosen.

## Docs map

- `docs/plans/new-site.md`: the plan of the site being built.
- `docs/backlog.md`: everything not done.
- `docs/decisions.md`: choices that look odd without their reason.
- `docs/assets.md`: where the fonts and the generated visuals come from.

## Invariants

- Never show the owner's initials: they are an insult in French.
