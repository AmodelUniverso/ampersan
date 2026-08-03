#!/usr/bin/env node
/*
 * Turns a live/new screenshot pair into one narrow side-by-side JPEG that is
 * small enough to actually look at.
 *
 *   node scripts/strip.mjs index            # whole page
 *   node scripts/strip.mjs index 3000 1400  # from y=3000, 1400px tall
 *   node scripts/strip.mjs index 0 0 375    # a different capture width
 */

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [name, offsetArg, heightArg, widthArg] = process.argv.slice(2);
const offset = Number(offsetArg ?? 0);
const slice = Number(heightArg ?? 0);
const width = Number(widthArg ?? 1440);
const DIR = join(ROOT, `.compare/${width}`);

const GAP = 24;
const TARGET = 620; // per-panel width in the output

async function panel(file) {
  let image = sharp(join(DIR, file));
  const meta = await image.metadata();
  const top = Math.min(offset, Math.max(meta.height - 1, 0));
  const height = slice ? Math.min(slice, meta.height - top) : meta.height - top;
  return sharp(
    await image.extract({ left: 0, top, width: meta.width, height }).toBuffer(),
  )
    .resize({ width: TARGET })
    .toBuffer();
}

const [live, next] = await Promise.all([panel(`${name}-live.png`), panel(`${name}-new.png`)]);
const [lm, nm] = await Promise.all([sharp(live).metadata(), sharp(next).metadata()]);
const height = Math.max(lm.height, nm.height);

const out = join(DIR, `${name}-strip.jpg`);
await sharp({
  create: {
    width: TARGET * 2 + GAP,
    height,
    channels: 3,
    background: { r: 60, g: 60, b: 60 },
  },
})
  .composite([
    { input: live, left: 0, top: 0 },
    { input: next, left: TARGET + GAP, top: 0 },
  ])
  .jpeg({ quality: 78 })
  .toFile(out);

console.log(`${out}   left = live, right = rebuild`);
