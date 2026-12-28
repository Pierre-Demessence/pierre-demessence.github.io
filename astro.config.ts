import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://pierre.demessence.fr',
  output: 'static',
  integrations: [sitemap()],
  // Pages of the site before this one.
  redirects: {
    '/projects': '/#projects',
    '/uses': '/',
  },
});
