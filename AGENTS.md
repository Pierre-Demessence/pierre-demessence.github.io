# AGENTS.md

Personal site of Pierre Demessence: a static Astro site whose home page is a WebGL2 fluid and light simulation.

## Commands

- Dev server: `npm run dev`
- Type check: `npm run check`
- Build: `npm run build`, into `dist/`
- There are no tests and no linter. Look at the page in a real browser after a visual change.

A push to `master` deploys to GitHub Pages (`.github/workflows/deploy.yml`).

## Layout

- `src/data/`: projects, jobs, skills and links. Adding a project or a job is an edit here only.
- `src/pages/`: `index` (the simulation, with the intro text), `resume` (plain, printable), `404`. Redirects are in `astro.config.ts`.
- `src/site/`: connects the page to the engine: chapters, pointer, tilt, controls, shapes.
- `src/engine/`: the simulation. It knows nothing of the site's content.
- `src/styles/`: `base.css` for every page, `world.css` for the dark pages.
- `public/og.jpg`: picture shown when the site is shared, a 1200 x 630 capture of the home page.

## Docs map

- `docs/technical/simulation.md`: how the liquid, the light and the solid text work. Read it before editing `src/engine/`.
- `docs/decisions.md`: choices that look odd without their reason.
- `docs/assets.md`: where the font and the icon come from.

## Markup the engine reads

- `data-solid`: the element's text becomes solid and is drawn by the canvas. `box`, `planet` and `hole` draw a shape instead.
- `data-calm`: body text. The light behind it is held down so that it stays readable.
- `data-scene` and `data-tint` on a section: its physics (`src/engine/scenes.ts`) and the liquid's colour, in linear RGB.
- `data-stage`: the box a scene's forces are centred on.

## Invariants

- Never show the owner's initials: they are an insult in French.
- Every page works without the canvas: real text in the HTML, hidden only under `.lit`.
- All text on top of the canvas sits in a `data-calm` element or has its own background.
- A solid element has no CSS transform, since its glyphs are drawn where the browser laid them out.
