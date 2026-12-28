# Assets

## Found

| File | What it is | Author | Page | Licence | Changes |
| --- | --- | --- | --- | --- | --- |
| `@fontsource-variable/newsreader`, and loaded by the `prototypes/a-*.html` pages | Newsreader, the font of the site and of prototype A | Production Type | <https://fonts.google.com/specimen/Newsreader> | SIL Open Font License 1.1 | None |
| Loaded by `prototypes/b-zoom.html` | Instrument Sans, the font of prototype B | Instrument | <https://fonts.google.com/specimen/Instrument+Sans> | SIL Open Font License 1.1 | None |
| Loaded by `prototypes/c-object.html` | Bricolage Grotesque, the font of prototype C | Atelier Triay | <https://fonts.google.com/specimen/Bricolage+Grotesque> | SIL Open Font License 1.1 | None |
| `src/assets/idlelol.png`, `prototypes/a/pictures/idlelol.png` | Screenshot of Idle LoL, which shows League of Legends art | The site's owner, art by Riot Games | <https://idlelol.ovh/> | None stated for the art | None |
| `src/assets/steam.jpg`, `prototypes/a/pictures/steam.jpg` | Screenshot of the Steam store with the badges, which shows game covers | The site's owner, covers by their publishers | <https://github.com/Pierre-Demessence/SteamAIGamesIndicator> | MIT for the repository, none stated for the covers | Renamed from `badge2.jpg` |

## Generated, to replace

| What | Where | What a replacement has to match |
| --- | --- | --- |
| Favicon, a plain orange square | `public/favicon.svg` | Square SVG, readable at 16 px, no initials |
| Orange block character | `src/game/hero.ts` and `prototypes/a/hero.js`, drawn on a canvas | Readable at 30 px. Poses: run, jump, sit, dangle, point, sleep, with eyes that can look anywhere |
| Block ship, minions and gold coins | `src/game/props.ts` (the ship) and `prototypes/a/props.js`, drawn on a canvas | The character's flat blocks. The ship is about 170 x 60 px with an open cockpit, a minion about 34 px tall |
| Voxel miniatures: room, black hole, sand block, cut planet | `prototypes/c/models.js`, rendered to `prototypes/c/frames/` | 704 frames of the same size, one continuous turn |
