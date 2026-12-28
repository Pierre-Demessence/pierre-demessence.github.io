# B1 The site where the page is a game

## Goal

Replace the current site with prototype A as a finished site: the four projects already published, the new résumé and About, a phone version, and the same character, movement and tricks the user already approved.

Status: the user has seen the pages of B1.2 and said to continue, with the menu at the top of the page and the phone layout as built. B1.3 to B1.7 are built and reviewed. The user tries the site.

## Request

> "What I want is something extremely impressive. Something that in a few seconds make people think 'wow this website is insane! How can this exist!'"

> "Don't put my initials 'PD' please, cause in french it's an insult"

> (on the liquid site) "it's also WAY too distracting. It's almost impossible to focus when reading"

> "I really like A. I think we should expand on A."

> "It would be nice if its autonomous movement were really the same as the player's."

> (asked whether to make this a real site before adding new worlds, starting with a short plan covering all the projects, a short About text, skills, a menu, the phone version, search and sharing, without the "Uses" page) "Yes"

> (on this plan) "I want to have a first version of the website which has the same "content" than the previous one, at least project wide. Because I'm still not sure which new projects to put on the website, so at the very least let's put at least the ones that are already published. But aside from projects, everything in the plan is good"

> "For the introduction let's remove the simulated world for now, maybe let's say games instead. And we'll review this sentence as we add more projects."

> (asked whether to correct this plan to match the latest prototype, with its four new tricks, its jump and Space to start, then build up to the pages of B1.2) "Ah yes, so yes let's do that"

## Source data

- `prototypes/a/data/experience.ts` and `links.ts`: jobs, education, skills, profiles. The CareGame job holds the press article as `link`.
- `src/data/projects.ts`, the published file: Idle LoL, Steam AI Games Indicator, CareGame and Epitech R-Type, each with a date, a description, tags and one link (`live`, `repo` or `article`). Used as it is.
- Pictures: `prototypes/a/pictures/idlelol.png` (1280x900) and `steam.jpg` (1207x610). CareGame and R-Type have none: the phone and the ship are drawn.
- Introduction: "Software developer. I build web apps, games and game engines." The page descriptions for search and sharing say the same, without simulated worlds.
- `git show 651dd79:src/pages/index.astro`: the About text (`.statement`) and the structured data for search engines.

## Acceptance criteria

- **AC1** The home page shows, in order: name and introduction, the 4 published projects in the order of the data file, About with skills, "Say hello" with the links.
- **AC2** Each project shows its published title, date, description, tags and link. Idle LoL and Steam AI Games Indicator show their screenshot, CareGame a phone that streams the page live, R-Type a ship among stars.
- **AC15** Each project keeps its trick from `prototypes/a-game.html`. While reading: he sleeps on the Idle LoL title and wakes up rich, the badge "Uses AI" lands on his head, he runs through the game inside the phone, and he shoots the R-Type title to pieces from the ship. While playing: waves of minions to jump on, a badge on each word he lands on in the Steam project, and the ship to fly for 12 seconds.
- **AC3** A menu leads to Projects, About and Résumé from every page. It is hidden while playing, and it is not a platform.
- **AC4** `/resume` shows the full résumé with the CareGame article, and prints as in the prototype. An unknown address shows the lost page.
- **AC5** `/projects` leads to the projects on the home page, and `/uses` to the home page.
- **AC6** From every line, he can reach every title and the button, at 2528x1247, 1440x810, 1280x720 and 390x844. Checked by a test on the route planner and by a browser script.
- **AC7** A full jump of the player is as high as his own, whatever the frame rate. A short press is a hop that brings him back to the line he left.
- **AC16** Space, the left and right arrows and WASD start the game from anywhere on the page. Space on a button presses it, Shift and Space scrolls up, and a key typed with Ctrl, Alt or Cmd does nothing here.
- **AC8** On a phone, reading works as on desktop: he follows, sits, and can be picked up with a finger without blocking scrolling elsewhere. "Play this page" shows touch controls: left, right, jump, with a longer press for a higher jump. In the ship, he flies to the finger and shoots while it is held.
- **AC9** With reduced motion on in the system, the page is complete at once, he sits still while the visitor reads, and nothing moves until they press "Play this page". The keys of AC16 do not start the game then, only the button does.
- **AC10** Without JavaScript, or if the game fails to start, all the text and links show and the button does not.
- **AC11** Everything works with the keyboard alone, Escape leaves the game, focus stays visible, and a screen reader reads whole words and sentences.
- **AC12** Each page has its title, description, icon and sharing picture (1200x630, taken from the real page). None shows the initials.
- **AC13** Chrome, Firefox and Safari's engine (Playwright's WebKit) open the site, play and leave the game without an error. Without the circle transition, the theme changes at once.
- **AC14** On this machine, the median frame while playing stays under 17 ms at 2528x1247.

## Design

- **Look and movement come from the prototype unchanged:** cream page for reading, night theme for the game. Reading has no dark theme, since the night belongs to the game.
- **Code:** `prototypes/a/game.js` (696 lines) and `toys.js` (339 lines) become strict TypeScript in `src/game/`: the page as a world, physics, route planner, his scripts, tricks, ending, drawing, input, reading and playing. The physics, the route planner and the counter do not touch the page, so that they can be tested. It knows nothing of the content: the markup says what a trick is (`data-trick`).
- **The tricks are those of `prototypes/a/toys.js`.** The planets, the dunes and the bars of `prototypes/a-worlds.html` wait for their own projects (B5), so their code is not carried over. Words still crumble when the ship shoots them. The keys 1 to 4, which replay a trick, stay in the prototype.
- **Adding a project later is an edit of `src/data/projects.ts`,** with an optional picture or trick. A project with neither shows as text alone.
- **The page is plain HTML first.** The script splits it into words, and hides what the opening reveals only once it runs.
- **More text means more full stops.** Only sentences count, not dates or tags. The counter keeps its gaps.
- **Publishing by hand while this is built.** A push would otherwise publish a half-finished site, as happened with the liquid one. `deploy.yml` runs only when started from GitHub.
- **New packages, approved with this plan:** `@fontsource-variable/newsreader` (the prototype's font, served by the site instead of Google), and for development only `vitest`, `eslint`, `@antfu/eslint-config`, `jiti`, configured as in create-corniflex.
- **Left out:** new projects (B5), new worlds (B2 to B4), sound, a timer, the "Uses" page.

## Checklist

- [x] **B1.1 Base.** `deploy.yml` without its `push` trigger. Vitest and ESLint, both run in the workflow before the build. The data files and the font package. The current pages stay until B1.2.
- [x] **B1.2 Layout of every page, without the game.** Home, résumé and lost page as static pages with the real content, the menu, the two project pictures, the phone and the ship, and a still picture of the character and of the touch controls, on desktop and phone. Replaces the current pages, components and styles, so the redirects of AC5 come with it.
  - Chosen: the menu stays at the top of the page and scrolls away.
  - Decided during the run: on a touch screen the corner button that leaves the game says "Read" instead of "Esc", and the arrow keys on "Play this page" are hidden, since a phone has neither key.
  - Decided during the run: "Print or save as PDF" is beside the profiles on the résumé, since the menu takes its place at the top.
- [x] **B1.3 The world and his movement.** Ground reading, physics, route planner and following, in TypeScript, with tests for AC6 and AC7.
  - Decided during the run: the tests use the layout of the real page, read from the browser at the four sizes into `src/game/fixtures/`.
  - Decided during the run: the first screen is a little less tall on a phone (46 to 44 rem at most) and on an upright tablet, since the jump back up to the button was too high there.
- [x] **B1.4 Opening, tricks, playing and ending.** As in the prototype, on the full page. The lost page and the résumé.
- [x] **B1.5 Phone.** Finger dragging, touch controls, and jump distances that fit a narrow page.
  - Decided during the run: a fourth touch button, down. Without it he cannot get past the line under the first screen, so most full stops are out of reach.
  - Decided during the run: on a narrow lost page, the "Play" button is at the bottom, since it covered "Résumé" in the menu.
- [x] **B1.6 For everyone.** Reduced motion, no script, keyboard, screen reader, Firefox and WebKit.
- [x] **B1.7 Search and sharing, and clearing up.** Titles, descriptions, structured data, icon (his face), sharing picture. Delete `prototypes/`. Update `AGENTS.md`, `README.md`, `docs/assets.md`, `docs/decisions.md`, and write `docs/technical/game.md`.
  - Decided during the run: the résumé has its own sharing picture. The lost page is kept out of search engines.

## For the user

- Visible after: the new site runs locally, complete, ready to be published by hand.
- Needs you: the choice in B1.2, then a try on a real phone and in Safari if you have a Mac or an iPhone (at the end).
