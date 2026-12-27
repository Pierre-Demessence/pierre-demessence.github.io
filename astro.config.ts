import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://pierre.demessence.fr',
  integrations: [sitemap()],
  // It would cover the simulation's own controls.
  devToolbar: { enabled: false },
  // Pages of the previous site that may still be linked.
  redirects: {
    '/projects': '/#work',
    '/uses': '/',
  },
});
