#!/usr/bin/env node
/*
 * End-to-end smoke test against the built site.
 *
 *   npx astro preview --port 4322
 *   node scripts/smoke.mjs
 *
 * Checks every route responds, that no internal link 404s, that no asset
 * fails, and that the four hand-written widgets (audio player, lightbox,
 * video facade, mobile menu) actually do something when driven.
 */

import { chromium } from 'playwright';
import { ROUTES } from './routes.mjs';

const ORIGIN = process.env.LOCAL_ORIGIN ?? 'http://localhost:4322';

let failures = 0;
const check = (ok, label, detail = '') => {
  if (!ok) failures += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? `  ${detail}` : ''}`);
};

// The headless shell has no audio device, so its default autoplay policy can
// refuse to start decoding even after a real click. The flag only affects this
// test harness — the site itself always plays from a user gesture.
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

/* ------------------------------------------------- routes and asset loads */

console.log('Routes and assets');
const badAssets = [];
const consoleErrors = [];
page.on('response', (r) => {
  if (r.status() >= 400 && new URL(r.url()).origin === ORIGIN) badAssets.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

const internalLinks = new Set();
for (const route of ROUTES) {
  const response = await page.goto(ORIGIN + route, { waitUntil: 'load' });
  const status = response?.status();
  if (status !== 200) check(false, route, `HTTP ${status}`);
  for (const href of await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')))) {
    internalLinks.add(href);
  }
}
check(true, `${ROUTES.length} routes served`);
check(badAssets.length === 0, 'no failed asset requests', badAssets.slice(0, 5).join(' | '));
check(consoleErrors.length === 0, 'no console errors', consoleErrors.slice(0, 3).join(' | '));

/* ------------------------------------------------------- internal links */

console.log('\nInternal links');
const broken = [];
for (const href of internalLinks) {
  if (href.startsWith('//') || href.startsWith('/#')) continue;
  const res = await page.request.get(ORIGIN + href);
  if (res.status() !== 200) broken.push(`${res.status()} ${href}`);
}
check(broken.length === 0, `${internalLinks.size} distinct internal links resolve`, broken.join(' | '));

/* ------------------------------------------------------------ audio player */

console.log('\nAudio player');
await page.goto(`${ORIGIN}/js_albums/tonati/`, { waitUntil: 'load' });
const audioSrc = await page.$eval('audio', (a) => a.getAttribute('src'));
check(!!audioSrc, 'track has a source', audioSrc ?? '');
const audioHead = await page.request.head(ORIGIN + audioSrc);
check(audioHead.status() === 200, 'mp3 is reachable', `HTTP ${audioHead.status()}`);
check(
  (await page.$eval('audio', (a) => a.getAttribute('preload'))) === 'none',
  'nothing downloads until play is pressed',
);
await page.click('.player__toggle');
await page.waitForTimeout(1200);
const playing = await page.$eval('audio', (a) => !a.paused && a.currentTime > 0);
check(playing, 'plays on click');
await page.click('.player__toggle');
check(await page.$eval('audio', (a) => a.paused), 'pauses on second click');

/* ---------------------------------------------------------------- lightbox */

console.log('\nGallery lightbox');
await page.goto(`${ORIGIN}/js_photo_albums/teatro-metropolitan/`, { waitUntil: 'load' });
const bricks = await page.$$eval('.brick', (b) => b.length);
check(bricks === 7, 'seven thumbnails', String(bricks));
await page.click('.brick');
check(await page.$eval('.lightbox', (d) => d.open), 'opens on click');
const first = await page.$eval('.lightbox img', (i) => i.src);
await page.click('.lightbox__nav--next');
await page.waitForTimeout(200);
const second = await page.$eval('.lightbox img', (i) => i.src);
check(first !== second, 'arrow advances to the next photo');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check(!(await page.$eval('.lightbox', (d) => d.open)), 'closes on Escape');

/* ----------------------------------------------------------- video facade */

console.log('\nVideo embed');
await page.goto(`${ORIGIN}/js_videos/tonati-video-lyric/`, { waitUntil: 'load' });
check((await page.$$('iframe')).length === 0, 'no iframe before the click');
await page.click('.embed__play');
await page.waitForTimeout(400);
const iframeSrc = await page.$eval('.embed iframe', (f) => f.src).catch(() => null);
check(!!iframeSrc && iframeSrc.includes('youtube-nocookie.com'), 'loads from youtube-nocookie on click', iframeSrc ?? '');

/* ------------------------------------------------------------ mobile menu */

console.log('\nMobile menu');
const phone = await browser.newContext({ viewport: { width: 375, height: 800 } });
const small = await phone.newPage();
await small.goto(ORIGIN + '/bio/', { waitUntil: 'load' });
check(!(await small.$eval('#mobile-nav', (n) => n.offsetHeight > 0)), 'panel closed by default');
await small.click('.hamburger');
await small.waitForTimeout(200);
check(await small.$eval('#mobile-nav', (n) => n.offsetHeight > 0), 'opens on tap');
check(
  (await small.$$eval('#mobile-nav a', (a) => a.length)) === 6,
  'lists all six sections',
);
await phone.close();

/* ------------------------------------------------------------- leftovers */

console.log('\nNo WordPress left behind');
await page.goto(ORIGIN + '/', { waitUntil: 'load' });
const html = await page.content();
for (const needle of ['wp-content', 'wp-includes', 'fonts.googleapis', 'bootstrapcdn', 'jquery']) {
  check(!html.includes(needle), `homepage has no "${needle}"`);
}

await browser.close();
console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
