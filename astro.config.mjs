import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE_URL } from './src/site.config.ts';
export default defineConfig({ site: SITE_URL, output: 'static', trailingSlash: 'ignore', integrations: [sitemap({ serialize: (i) => ({ ...i, url: i.url.replace(/(.)\/$/, '$1') }), filter: (p) => !/\/(r|404|bingo)\/?$/.test(new URL(p).pathname) })] });
