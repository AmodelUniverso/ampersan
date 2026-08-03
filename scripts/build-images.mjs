#!/usr/bin/env node
/*
 * One-shot asset pipeline: WordPress uploads -> optimised public/img.
 *
 * The uploads folder is 1.1 GB, mostly 11-29 MB camera JPEGs that WordPress
 * was serving essentially untouched. Only 42 images are actually referenced by
 * the site; this script re-encodes those to AVIF + WebP at the widths each one
 * is really displayed at, and writes the intrinsic dimensions to
 * src/data/image-dimensions.ts so every <img> can carry width/height.
 *
 *   npm run images
 *
 * Requires public_html/ (the untouched cPanel backup) to be present. It is
 * gitignored, so this is a build-once step, not part of `astro build`.
 */

import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UPLOADS = join(ROOT, 'public_html/wp-content/uploads');
const OUT = join(ROOT, 'public/img');

/* ------------------------------------------------------------------ manifest */

const GALLERY = {
  'teatro-metropolitan': [
    '2017/03/image8.jpg',
    '2017/03/image2.jpg',
    '2017/03/image5.jpg',
    '2017/03/image1.jpg',
    '2017/03/image7.jpg',
    '2017/03/image6.jpg',
    '2017/03/image4.jpg',
  ],
  'festival-tierra-adentro-lunario-auditorio-nacional': [
    '2016/11/1.jpg',
    '2016/11/2.jpg',
    '2016/11/3.jpg',
    '2016/11/4.jpg',
    '2016/11/5.jpg',
    '2016/11/6.jpg',
    '2016/11/7.jpg',
    '2016/11/8.jpg',
  ],
};

const COVERS = {
  'mujer-espiritu': '2021/09/Portada-Mujer-Espíritu.jpg',
  tonati: '2021/09/Portada-Tonati.jpg',
  'cuando-muere-una-lengua': '2021/09/Portada-Cuando-muere-una-lengua.jpg',
  baquine: '2021/09/Portada-Baquiné.jpg',
  'cancion-del-bracero': '2021/09/Canción-del-bracero.jpg',
  '10-anos': '2021/09/Portada-Ampersan-10-años-3000x3000.jpg',
  autorreverse: '2017/03/P-Autorreverse.jpg',
  'flor-de-biznaga-en-concierto': '2016/11/P-Flor-de-biznaga-2.jpg',
  nightride: '2016/11/aaa.jpg',
};

const VIDEO_THUMBS = {
  'ampersan-dolorosa-6-conejo': '2023/03/Captura-de-pantalla-2023-03-09-a-las-14.19.30.png',
  'ampersan-por-savia-content': '2021/09/IMG_7910.png',
  'ampersan-cineamano-en-pva': '2021/09/IMG_7907.png',
  'ampersan-en-mbm-sessions': '2021/09/IMG_7890.png',
  'tonati-video-lyric': '2021/09/IMG_7899.png',
  'mujer-espiritu-english-subtitles': '2021/09/IMG_7902.png',
  'baquine-video-oficial': '2021/09/IMG_7904.png',
};

/** Page slug -> the photo the theme used behind that page's title bar. */
const HEADINGS = {
  bio: '2021/09/Ampersan-live-GDL-19-48.jpg',
  contact: '2021/09/Ampersan-live-GDL-19-34.jpg',
  discography: '2021/09/Ampersan-live-GDL-19-16.jpg',
  events: '2021/09/Ampersan-live-GDL-19-57.jpg',
  galeria: '2021/09/Ampersan-live-GDL-19-20.jpg',
  videos: '2021/09/Ampersan-live-GDL-19-46.jpg',
};

const GALLERY_COVERS = {
  'teatro-metropolitan': '2017/03/image6.jpg',
  'festival-tierra-adentro-lunario-auditorio-nacional': '2016/11/13.jpg',
};

const EVENT_POSTERS = {
  'presentacion-del-disco-6-conejo-en-el-teatro-de-la-ciudad-esperanza-iris':
    '2023/03/AMPERSAN-ECARD-01.jpg',
};

/**
 * Poster frames for the four videos stacked on the homepage.
 *
 * Those were raw YouTube iframes, so the picture a visitor saw before pressing
 * play was YouTube's own thumbnail — not the artwork on the Videos page. The
 * facade in VideoEmbed.astro needs a local poster, so fetch and self-host the
 * same frames rather than substitute a different image (or hotlink ytimg).
 */
const HERO_POSTERS = {
  'ampersan-dolorosa-6-conejo': 'Pvu_yn9QVEM',
  'mujer-espiritu-english-subtitles': 'GHIRcKf_EUI',
  'tonati-video-lyric': 'yjvCf8QMYfo',
  'baquine-video-oficial': 'kiAxE2xd174',
};

/** Every job: [source relative to uploads/, output stem under public/img/, widths]. */
const jobs = [];
const push = (src, out, widths) => jobs.push({ src, out, widths });

for (const [slug, src] of Object.entries(COVERS)) push(src, `covers/${slug}`, [300, 600, 1200]);
for (const [slug, src] of Object.entries(VIDEO_THUMBS)) push(src, `videos/${slug}`, [480, 960]);
for (const [slug, src] of Object.entries(HEADINGS)) push(src, `heading/${slug}`, [960, 1920]);
for (const [slug, src] of Object.entries(GALLERY_COVERS)) push(src, `gallery/${slug}-cover`, [480, 960]);
for (const [slug, src] of Object.entries(EVENT_POSTERS)) push(src, `events/${slug}`, [400, 800]);
for (const [album, photos] of Object.entries(GALLERY)) {
  photos.forEach((src, i) => push(src, `gallery/${album}/${i + 1}`, [480, 960, 1600]));
}

/* --------------------------------------------------------------- encoding */

const AVIF = { quality: 55, effort: 5 };
const WEBP = { quality: 80, effort: 5 };

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/** Encode one source at every requested width, skipping upscales. */
async function encode({ src, out, widths }) {
  const from = join(UPLOADS, src);
  if (!(await exists(from))) {
    console.error(`  MISSING SOURCE  ${src}`);
    return null;
  }

  const input = sharp(from, { failOn: 'none' }).rotate();
  const meta = await input.metadata();
  const natural = meta.width ?? 0;

  await mkdir(dirname(join(OUT, out)), { recursive: true });

  // Never upscale: a 309px original stays 309px even if 960 was requested.
  const targets = [...new Set(widths.map((w) => Math.min(w, natural)))].sort((a, b) => a - b);

  for (const w of targets) {
    const resized = sharp(from, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true });
    await resized.clone().avif(AVIF).toFile(join(OUT, `${out}-${w}.avif`));
    await resized.clone().webp(WEBP).toFile(join(OUT, `${out}-${w}.webp`));
  }

  const largest = targets[targets.length - 1];
  const scale = largest / natural;
  return {
    out,
    width: largest,
    height: Math.round((meta.height ?? 0) * scale),
    widths: targets,
  };
}

/* ------------------------------------------------------------------- main */

async function main() {
  if (!(await exists(UPLOADS))) {
    console.error(`\nCannot find ${UPLOADS}`);
    console.error('This script needs the original WordPress backup in public_html/.\n');
    process.exit(1);
  }

  console.log(`Processing ${jobs.length} images...\n`);
  const dims = {};
  let done = 0;

  for (const job of jobs) {
    const result = await encode(job);
    if (result) {
      dims[result.out] = { w: result.width, h: result.height, widths: result.widths };
      done += 1;
      process.stdout.write(`\r  ${done}/${jobs.length}  ${result.out.padEnd(60)}`);
    }
  }
  console.log('\n');

  // Single-size assets: no srcset, just the smallest sane encode.
  await mkdir(join(OUT, 'bg'), { recursive: true });
  await sharp(join(UPLOADS, '2017/01/dark-background.jpg'))
    .resize({ width: 1920, withoutEnlargement: true })
    .webp({ quality: 70 })
    .toFile(join(OUT, 'bg/dark-background.webp'));

  const logoSrc = join(UPLOADS, '2021/09/Captura-de-pantalla-2021-09-22-a-las-20.48.33.png');
  const logoMeta = await sharp(logoSrc).metadata();
  await sharp(logoSrc).webp({ quality: 92 }).toFile(join(OUT, 'logo.webp'));
  await sharp(logoSrc)
    .resize({ height: 180, withoutEnlargement: true })
    .webp({ quality: 92 })
    .toFile(join(OUT, 'logo-2x.webp'));
  dims['logo'] = { w: logoMeta.width, h: logoMeta.height, widths: [logoMeta.width] };

  // Homepage poster frames, pulled once from YouTube and stored locally.
  await mkdir(join(OUT, 'hero'), { recursive: true });
  for (const [slug, id] of Object.entries(HERO_POSTERS)) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      const meta = await sharp(buffer).metadata();
      const widths = [960, 1920].filter((w) => w <= (meta.width ?? 0));
      if (!widths.length) widths.push(meta.width ?? 960);
      for (const w of widths) {
        const resized = sharp(buffer).resize({ width: w, withoutEnlargement: true });
        await resized.clone().avif(AVIF).toFile(join(OUT, `hero/${slug}-${w}.avif`));
        await resized.clone().webp(WEBP).toFile(join(OUT, `hero/${slug}-${w}.webp`));
      }
      const largest = widths[widths.length - 1];
      dims[`hero/${slug}`] = {
        w: largest,
        h: Math.round(((meta.height ?? 0) * largest) / (meta.width ?? 1)),
        widths,
      };
    } catch (error) {
      console.error(`  Could not fetch poster for ${slug}: ${error.message}`);
    }
  }

  const favSrc = join(UPLOADS, '2023/03/cropped-AMPERSAN_6_CONEJO-3000X3000.jpg');
  for (const size of [32, 180, 192, 512]) {
    await sharp(favSrc).resize(size, size).png({ compressionLevel: 9 }).toFile(join(ROOT, `public/icon-${size}.png`));
  }

  const banner =
    '// Generated by scripts/build-images.mjs — do not edit by hand.\n' +
    '// Intrinsic dimensions of the largest encode, so every <img> can set\n' +
    '// width/height and reserve its space before the bytes arrive.\n\n';
  const body =
    'export const dimensions = ' +
    JSON.stringify(dims, null, 2) +
    ' as const;\n\n' +
    'export type ImageKey = keyof typeof dimensions;\n';
  await writeFile(join(ROOT, 'src/data/image-dimensions.ts'), banner + body);

  console.log(`Wrote ${Object.keys(dims).length} entries to src/data/image-dimensions.ts`);
}

await main();
