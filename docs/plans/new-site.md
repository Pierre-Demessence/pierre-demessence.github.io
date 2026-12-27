# B1 The site where the page is a game

## Goal

Replace the current site with prototype A as a finished site: all of the content, a phone version, and the same character, movement and tricks the user already approved.

## Request

> "What I want is something extremely impressive. Something that in a few seconds make people think 'wow this website is insane! How can this exist!'"

> "Don't put my initials 'PD' please, cause in french it's an insult"

> (on the liquid site) "it's also WAY too distracting. It's almost impossible to focus when reading"

> "I really like A. I think we should expand on A."

> "It would be nice if its autonomous movement were really the same as the player's."

> (asked whether to make this a real site before adding new worlds, starting with a short plan covering all the projects, a short About text, skills, a menu, the phone version, search and sharing, without the "Uses" page) "Yes"

## Source data

- `prototypes/a/data/experience.ts` and `links.ts`: jobs, education, skills, profiles. The CareGame job holds the press article as `link`.
- `git show 651dd79:src/data/projects.ts`: 6 featured and 10 other projects, with links. Drop its `scene` and `tint` fields. The descriptions of the 10 others have no full stop.
- `git show 651dd79:src/pages/index.astro`: the About text (`.statement`) and the structured data for search engines.

## Acceptance criteria

- **AC1** The home page shows, in order: name and introduction, 6 featured projects, 10 other projects, About with skills, "Say hello" with the links.
- **AC2** ProcUniverse, CorniSand and Claude Analytics keep their drawings and tricks. ProcPlanet, the ECS engine and Idle LoL show a real screenshot, with no trick.
- **AC3** A menu leads to Projects, About and Résumé from every page. It is hidden while playing, and it is not a platform.
- **AC4** `/resume` shows the full résumé with the CareGame article, and prints as in the prototype. An unknown address shows the lost page.
- **AC5** `/projects` leads to the projects on the home page, and `/uses` to the home page.
- **AC6** From every line, he can reach every title and the button, at 2528x1247, 1440x810, 1280x720 and 390x844. Checked by a test on the route planner and by a browser script.
- **AC7** His own jumps and the player's have the same height, whatever the frame rate.
- **AC8** On a phone, reading works as on desktop: he follows, sits, and can be picked up with a finger without blocking scrolling elsewhere. "Play this page" shows touch controls: left, right, jump.
- **AC9** With reduced motion on in the system, the page is complete at once, he sits still while the visitor reads, and nothing moves until they press "Play this page".
- **AC10** Without JavaScript, or if the game fails to start, all the text and links show and the button does not.
- **AC11** Everything works with the keyboard alone, Escape leaves the game, focus stays visible, and a screen reader reads whole words and sentences.
- **AC12** Each page has its title, description, icon and sharing picture (1200x630, taken from the real page). None shows the initials.
- **AC13** Chrome, Firefox and Safari's engine (Playwright's WebKit) open the site, play and leave the game without an error. Without the circle transition, the theme changes at once.
- **AC14** On this machine, the median frame while playing stays under 17 ms at 2528x1247.

## Design

- **Look and movement come from the prototype unchanged:** cream page for reading, night theme for the game. Reading has no dark theme, since the night belongs to the game.
- **Code:** `prototypes/a/game.js` is one 665-line file. It becomes strict TypeScript in `src/game/`: the page as a world, physics, route planner, his scripts, tricks, ending, drawing, input, reading and playing. The physics, the route planner and the counter do not touch the page, so that they can be tested. It knows nothing of the content: the markup says what a trick is (`data-trick`).
- **The page is plain HTML first.** The script splits it into words, and hides what the opening reveals only once it runs.
- **More text means more full stops.** Only sentences count, so the 10 other projects add none. The counter keeps its gaps.
- **Publishing by hand while this is built.** A push would otherwise publish a half-finished site, as happened with the liquid one. `deploy.yml` runs only when started from GitHub.
- **New packages, approved with this plan:** `@fontsource-variable/newsreader` (the prototype's font, served by the site instead of Google), and for development only `vitest`, `eslint`, `@antfu/eslint-config`, `jiti`, configured as in create-corniflex.
- **Left out:** new worlds (B2 to B4), sound, a timer, the "Uses" page.

## Checklist

- [ ] **B1.1 Base.** `deploy.yml` without its `push` trigger. Vitest and ESLint, both run in the workflow before the build. The data files, the font, the redirects. The current pages stay until B1.2.
- [ ] **B1.2 Layout of every page, without the game.** Home, résumé and lost page as static pages with the real content, the menu, the three screenshots, and a still picture of the character and of the touch controls, on desktop and phone. Replaces the current pages, components and styles.
  - Needs you: look at the pages on desktop and phone, and choose (stops the run)
- [ ] **B1.3 The world and his movement.** Ground reading, physics, route planner and following, in TypeScript, with tests for AC6 and AC7.
- [ ] **B1.4 Opening, tricks, playing and ending.** As in the prototype, on the full page. The lost page and the résumé.
- [ ] **B1.5 Phone.** Finger dragging, touch controls, and jump distances that fit a narrow page.
- [ ] **B1.6 For everyone.** Reduced motion, no script, keyboard, screen reader, Firefox and WebKit.
- [ ] **B1.7 Search and sharing, and clearing up.** Titles, descriptions, structured data, icon (his face), sharing picture. Delete `prototypes/`. Update `AGENTS.md`, `README.md`, `docs/assets.md`, `docs/decisions.md`, and write `docs/technical/game.md`.

## For the user

- Visible after: the new site runs locally, complete, ready to be published by hand.
- Needs you: the choice in B1.2, then a try on a real phone and in Safari if you have a Mac or an iPhone (at the end).
