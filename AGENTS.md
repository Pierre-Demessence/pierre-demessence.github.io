# AGENTS.md

Personal site of Pierre Demessence, a static Astro site. Its home page is secretly a game: a character lives in the text, and the visitor can play him.

## Commands

- Dev server: `npm run dev`
- Type check: `npm run check`
- Build: `npm run build`, into `dist/`
- Tests: `npm run test`, next to the code they test as `*.test.ts`
- Lint: `npm run lint`, and `npm run lint:fix`. It does not cover `.astro` files.
- Look at the page in a real browser after a visual change.

**The site is published by hand:** the workflow `.github/workflows/deploy.yml` runs only when started from GitHub, and publishes what is on `master`. A push publishes nothing.

## Layout

- `src/data/`: projects, jobs and profiles. Adding one is an edit here only. A project's picture goes in `src/assets/`.
- `src/pages/`: `index`, `resume`, `404`. The addresses of older pages redirect, in `astro.config.ts`.
- `src/components/`, `src/layouts/Page.astro`, `src/styles/`: the shared parts. `base.css` is for every page, `page.css` for the home and lost pages, `resume.css` for the résumé.
- `src/game/`: the character, his world and the game. How it works: `docs/technical/game.md`.

## Docs map

- `docs/plans/new-site.md`: the plan of this site, kept until the user has tried it.
- `docs/technical/game.md`: how the game works, how to add a project, and what to do after a change of layout.
- `docs/backlog.md`: everything not done.
- `docs/decisions.md`: choices that look odd without their reason.
- `docs/assets.md`: where the fonts and the generated visuals come from.

## Invariants

- Never show the owner's initials: they are an insult in French.
- After a change of layout or content on the home page, read the layouts of the tests again (`docs/technical/game.md`), or they check a page that no longer exists.
- `physics.ts`, `route.ts`, `pilot.ts`, `step.ts` and `stops.ts` in `src/game/` never touch the page.
