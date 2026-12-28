# pierre.demessence.fr

My personal site, built with [Astro](https://astro.build). The page is also a game: press Space, and run and jump on its words.

![The home page: my name in large letters, and a small orange character on the button "Play this page"](public/share.png)

**Live**: [pierre.demessence.fr](https://pierre.demessence.fr)

## Quick Start

```bash
npm install
npm run dev       # local dev server at localhost:4321
npm run test      # unit tests
npm run lint      # ESLint
npm run build     # production build to dist/
npm run preview   # preview production build locally
```

## Project Structure

```text
src/
  assets/       # Project pictures
  components/   # Astro components (menu, project)
  data/         # Projects, jobs and profiles
  game/         # The character, his world and the game
  layouts/      # The head shared by every page
  pages/        # Home, résumé and page not found
  styles/       # CSS
public/         # Static assets (icons, sharing pictures, CNAME)
```

## Deployment

The site is on GitHub Pages. To publish what is on `master`, start the
"Deploy to GitHub Pages" workflow from the Actions tab on GitHub.
