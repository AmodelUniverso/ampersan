#!/usr/bin/env node
/*
 * Side-by-side screenshots: the live WordPress site next to the local rebuild.
 *
 *   node scripts/compare.mjs                    # every route, 1440px
 *   node scripts/compare.mjs /bio/ /contact/    # just these
 *   node scripts/compare.mjs --width 375        # phone
 *
 * Writes <out>/<route>-live.png and <route>-new.png plus a side-by-side
 * strip, so "does it look the same?" is a question you answer by looking.
 */

import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ROUTES } from './routes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const LIVE = 'https://ampersan.mx';
const LOCAL = process.env.LOCAL_ORIGIN ?? 'http://localhost:4321';


const args = process.argv.slice(2);
const widthFlag = args.indexOf('--width');
const width = widthFlag >= 0 ? Number(args[widthFlag + 1]) : 1440;
if (widthFlag >= 0) args.splice(widthFlag, 2);
const onlyFlag = args.indexOf('--only');
const only = onlyFlag >= 0 ? args[onlyFlag + 1] : null;
if (onlyFlag >= 0) args.splice(onlyFlag, 2);

const routes = args.length ? args : ROUTES;
const OUT = join(ROOT, `.compare/${width}`);

const fileName = (route) => (route === '/' ? 'index' : route.replace(/^\/|\/$/g, '').replace(/\//g, '__'));

async function shoot(page, url, path) {
  // Not networkidle: the live site's YouTube iframes never let the network
  // go quiet, so it would time out on every page that embeds one.
  await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
  // Force lazy images and any scroll-triggered reveals to settle.
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let y = 0;
      const step = () => {
        y += window.innerHeight;
        window.scrollTo(0, y);
        if (y < document.body.scrollHeight) setTimeout(step, 60);
        else {
          window.scrollTo(0, 0);
          setTimeout(resolve, 400);
        }
      };
      step();
    });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path, fullPage: true });
}

const browser = await chromium.launch();
await mkdir(OUT, { recursive: true });

for (const route of routes) {
  const name = fileName(route);
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // The old site pulls Font Awesome from a CDN that is often slow; ignore it.
  page.on('pageerror', () => {});

  try {
    if (only !== 'new') await shoot(page, LIVE + route, join(OUT, `${name}-live.png`));
  } catch (error) {
    console.error(`  live ${route}: ${error.message.split('\n')[0]}`);
  }
  try {
    if (only !== 'live') await shoot(page, LOCAL + route, join(OUT, `${name}-new.png`));
  } catch (error) {
    console.error(`  new  ${route}: ${error.message.split('\n')[0]}`);
  }

  await context.close();
  console.log(`✓ ${route}`);
}

await browser.close();
console.log(`\nScreenshots in ${OUT}`);
