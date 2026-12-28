import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://pierre.demessence.fr',
  output: 'static',
  integrations: [sitemap()],
});
