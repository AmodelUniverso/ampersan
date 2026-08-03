import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://ampersan.mx',
  output: 'static',
  // The WordPress site served every URL with a trailing slash. Keeping that
  // shape means no inbound link, search result or shared post breaks.
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Off so screenshot comparisons against the live site aren't polluted by it.
  devToolbar: { enabled: false },
  integrations: [
    sitemap({
      changefreq: 'monthly',
      priority: 0.7,
      serialize(item) {
        if (item.url === 'https://ampersan.mx/') {
          return { ...item, priority: 1.0, changefreq: 'weekly' };
        }
        if (/\/(bio|discography|videos|galeria|events|contact)\/$/.test(item.url)) {
          return { ...item, priority: 0.9 };
        }
        return item;
      },
    }),
  ],
});
