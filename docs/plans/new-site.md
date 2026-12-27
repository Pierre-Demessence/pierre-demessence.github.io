# B1 The site where the page is a game

## Goal

Replace the current site with prototype A as a finished site: the four projects already published, the new résumé and About, a phone version, and the same character, movement and tricks the user already approved.

## Request

> "What I want is something extremely impressive. Something that in a few seconds make people think 'wow this website is insane! How can this exist!'"

> "Don't put my initials 'PD' please, cause in french it's an insult"

> (on the liquid site) "it's also WAY too distracting. It's almost impossible to focus when reading"

> "I really like A. I think we should expand on A."

> "It would be nice if its autonomous movement were really the same as the player's."

> (asked whether to make this a real site before adding new worlds, starting with a short plan covering all the projects, a short About text, skills, a menu, the phone version, search and sharing, without the "Uses" page) "Yes"

> (on this plan) "I want to have a first version of the website which has the same "content" than the previous one, at least project wide. Because I'm still not sure which new projects to put on the website, so at the very least let's put at least the ones that are already published. But aside from projects, everything in the plan is good"

> "For the introduction let's remove the simulated world for now, maybe let's say games instead. And we'll review this sentence as we add more projects."

## Source data

- `prototypes/a/data/experience.ts` and `links.ts`: jobs, education, skills, profiles. The CareGame job holds the press article as `link`.
- `src/data/projects.ts`, the published file: Idle LoL, Steam AI Games Indicator, CareGame and Epitech R-Type, each with a date, a description, tags and one link (`live`, `repo` or `article`). Used as it is.
- Pictures: `badge1.jpg` (675x292), `badge2.jpg` (1207x610) and `banner.jpg` (1258x535) in the SteamAIGamesIndicator repository. CareGame has none here, and the R-Type repository holds the game's sprites; no screenshot was found in it.
- Introduction: "Software developer. I build web apps, games and game engines." The page descriptions for search and sharing say the same, without simulated worlds.
- `git show 651dd79:src/pages/index.astro`: the About text (`.statement`) and the structured data for search engines.

## Acceptance criteria

- **AC1** The home page shows, in order: name and introduction, the 4 published projects in the order of the data file, About with skills, "Say hello" with the links.
- **AC2** Each project shows its published title, date, description, tags and link. Idle LoL shows a real screenshot and Steam AI Games Indicator a picture from its repository, with no trick. The prototype's three tricks stay: he rides the planets beside R-Type, bounces along the bars beside CareGame, and the About title crumbles under him.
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
- **The tricks move to what they suit.** R-Type is a space shooter, so it gets the planets. CareGame streams games, so its bars read as signal strength. The crumbling words go to About without the dunes picture, which only made sense beside CorniSand.
- **Adding a project later is an edit of `src/data/projects.ts`,** with an optional picture or trick. A project with neither shows as text alone.
- **The page is plain HTML first.** The script splits it into words, and hides what the opening reveals only once it runs.
- **More text means more full stops.** Only sentences count, not dates or tags. The counter keeps its gaps.
- **Publishing by hand while this is built.** A push would otherwise publish a half-finished site, as happened with the liquid one. `deploy.yml` runs only when started from GitHub.
- **New packages, approved with this plan:** `@fontsource-variable/newsreader` (the prototype's font, served by the site instead of Google), and for development only `vitest`, `eslint`, `@antfu/eslint-config`, `jiti`, configured as in create-corniflex.
- **Left out:** new projects (B5), new worlds (B2 to B4), sound, a timer, the "Uses" page.

## Checklist

- [ ] **B1.1 Base.** `deploy.yml` without its `push` trigger. Vitest and ESLint, both run in the workflow before the build. The data files, the font, the redirects. The current pages stay until B1.2.
- [ ] **B1.2 Layout of every page, without the game.** Home, résumé and lost page as static pages with the real content, the menu, the two project pictures, the planets and the bars, and a still picture of the character and of the touch controls, on desktop and phone. Replaces the current pages, components and styles.
  - Needs you: look at the pages on desktop and phone, and choose (stops the run)
- [ ] **B1.3 The world and his movement.** Ground reading, physics, route planner and following, in TypeScript, with tests for AC6 and AC7.
- [ ] **B1.4 Opening, tricks, playing and ending.** As in the prototype, on the full page. The lost page and the résumé.
- [ ] **B1.5 Phone.** Finger dragging, touch controls, and jump distances that fit a narrow page.
- [ ] **B1.6 For everyone.** Reduced motion, no script, keyboard, screen reader, Firefox and WebKit.
- [ ] **B1.7 Search and sharing, and clearing up.** Titles, descriptions, structured data, icon (his face), sharing picture. Delete `prototypes/`. Update `AGENTS.md`, `README.md`, `docs/assets.md`, `docs/decisions.md`, and write `docs/technical/game.md`.

## For the user

- Visible after: the new site runs locally, complete, ready to be published by hand.
- Needs you: the choice in B1.2, then a try on a real phone and in Safari if you have a Mac or an iPhone (at the end).
