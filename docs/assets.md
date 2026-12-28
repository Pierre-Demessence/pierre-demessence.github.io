# Assets

## Found

| File | What it is | Author | Page | Licence | Changes |
| --- | --- | --- | --- | --- | --- |
| `@fontsource-variable/newsreader` | Newsreader, the font of the site | Production Type | <https://fonts.google.com/specimen/Newsreader> | SIL Open Font License 1.1 | None |
| `src/assets/idlelol.png` | Screenshot of Idle LoL, which shows League of Legends art | The site's owner, art by Riot Games | <https://idlelol.ovh/> | None stated for the art | None |
| `src/assets/steam.jpg` | Screenshot of the Steam store with the badges, which shows game covers | The site's owner, covers by their publishers | <https://github.com/Pierre-Demessence/SteamAIGamesIndicator> | MIT for the repository, none stated for the covers | Renamed from `badge2.jpg` |

## Generated, to replace

| What | Where | What a replacement has to match |
| --- | --- | --- |
| Icon, the character's face | `public/favicon.svg`, and `public/apple-touch-icon.png` made from it | Square SVG, readable at 16 px, no initials. PNG of 180 px with no rounded corners |
| Orange block character | `src/game/hero.ts`, drawn on a canvas | Readable at 30 px. Poses: run, jump, sit, dangle, point, sleep, with eyes that can look anywhere |
| Block ship, minions and gold coins | `src/game/props.ts`, drawn on a canvas | The character's flat blocks. The ship is about 170 x 60 px with an open cockpit, a minion about 34 px tall |

The sharing pictures, `public/share.png` and `public/share-resume.png`, are screenshots of the home page and of the résumé at 1200x630. Take them again when those pages change.
