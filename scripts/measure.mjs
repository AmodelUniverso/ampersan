#!/usr/bin/env node
/*
 * Numeric layout diff: measures the same boxes on the live WordPress page and
 * on the rebuild, and prints them side by side.
 *
 * Screenshots tell you something looks off; this tells you by how many pixels.
 *
 *   node scripts/measure.mjs            # 1440px
 *   node scripts/measure.mjs 375        # phone
 */

import { chromium } from 'playwright';

const LIVE = 'https://ampersan.mx';
const LOCAL = process.env.LOCAL_ORIGIN ?? 'http://localhost:4322';
const width = Number(process.argv[2] ?? 1440);

/** [page, selectors on the live theme, the matching selectors here] */
const PAGES = [
  [
    'bio',
    { heading: '#heading_area', h1: 'h1.title_full_color', content: '.lc_content_full' },
    { heading: '.heading-area', h1: '.heading-area h1', content: '.content-pad' },
  ],
  [
    'discography',
    { heading: '#heading_area', grid: '.albums_container', card: '.single_album_item' },
    { heading: '.heading-area', grid: '.grid', card: '.card' },
  ],
  [
    'videos',
    { heading: '#heading_area', item: '.single_video_item' },
    { heading: '.heading-area', item: '.item' },
  ],
  [
    'galeria',
    { heading: '#heading_area', brick: '.lc_blog_masonry_brick' },
    { heading: '.heading-area', brick: '.brick' },
  ],
  [
    'contact',
    { heading: '#heading_area', left: '.contact_left', right: '.contact_right' },
    { heading: '.heading-area', left: '.col', right: '.col + .col' },
  ],
  [
    'js_albums/10-anos',
    { heading: '#heading_area', left: '.album_left', right: '.album_right' },
    { heading: '.heading-area', left: '.album__left', right: '.album__right' },
  ],
];

const browser = await chromium.launch();

async function probe(url, selectors) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
    await page.waitForTimeout(900);
    return await page.evaluate((sels) => {
      const out = {};
      for (const [key, sel] of Object.entries(sels)) {
        const el = document.querySelector(sel);
        if (!el) {
          out[key] = '—';
          continue;
        }
        const b = el.getBoundingClientRect();
        out[key] = `${Math.round(b.width)}x${Math.round(b.height)} @${Math.round(b.x)},${Math.round(
          b.y + window.scrollY,
        )}`;
      }
      return out;
    }, selectors);
  } catch (error) {
    return { error: error.message.split('\n')[0] };
  } finally {
    await context.close();
  }
}

console.log(`Viewport ${width}px — "WxH @x,y"\n`);

for (const [route, liveSel, localSel] of PAGES) {
  const [live, local] = await Promise.all([
    probe(`${LIVE}/${route}/`, liveSel),
    probe(`${LOCAL}/${route}/`, localSel),
  ]);
  console.log(route);
  for (const key of Object.keys(liveSel)) {
    const a = live[key] ?? live.error ?? '—';
    const b = local[key] ?? local.error ?? '—';
    console.log(`  ${key.padEnd(9)} live ${String(a).padEnd(22)} local ${b}${a === b ? '  ✓' : ''}`);
  }
  console.log();
}

await browser.close();
