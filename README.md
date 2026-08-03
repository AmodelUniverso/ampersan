# ampersan.mx

Static rebuild of the Ampersan website, replacing the WordPress 4.7.23 install
that was running on cPanel/PHP 7.4. Same design, same URLs, no database.

- **Astro 4**, static output, deployed to **Cloudflare Pages**
- 31 pages, all prerendered
- No jQuery, no Visual Composer, no RevSlider, no third-party CSS or fonts
- ~52 KB on first paint (HTML + CSS + 0.2 KB of JS)

## Commands

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # -> dist/
npm run preview    # serve dist/ on :4322
```

## Deploying to Cloudflare Pages

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 20 or newer |

`public/_redirects` and `public/_headers` are picked up automatically. Point
the `ampersan.mx` DNS at the Pages project only after checking the
`*.pages.dev` preview.

## Layout

```
scripts/
  build-images.mjs   uploads/ -> public/img (AVIF + WebP); writes image-dimensions.ts
  build-icons.mjs    freezes six Simple Icons brand paths into a source file
  compare.mjs        side-by-side screenshots, live site vs this one
  measure.mjs        numeric layout diff of the same boxes on both sites
  smoke.mjs          routes, links, audio, lightbox, video, mobile menu
  strip.mjs          joins a screenshot pair into one viewable image
src/
  content/           albums (9), events (5), photoAlbums (2) — Markdown
  data/              site.ts, videos.ts, image-dimensions.ts (generated)
  components/        Header, Footer, AudioPlayer, Gallery, VideoEmbed, …
  pages/             one file per route; js_* folders keep the WordPress URLs
public/
  audio/   img/   _redirects   _headers   robots.txt
```

### Regenerating assets

`public/img` and `src/data/image-dimensions.ts` are built from the original
WordPress backup, which is gitignored because it is 2.6 GB:

```bash
npm run images     # needs public_html/ present
```

The script reads only the 42 images the site actually uses and re-encodes them
to AVIF + WebP at the widths they are displayed at (1.1 GB of source → 13 MB).
It also fetches the four YouTube poster frames the homepage shows before you
press play, so nothing is hotlinked at runtime.

## Editing content

There is no CMS. Each release, show and gallery is a Markdown file:

- **New show** — add `src/content/events/<slug>.md` with `title`, `date`,
  `dateLabel`, `time`, `location`, `venue`, optional `ticketUrl`. It appears on
  `/events/` while the date is in the future and moves to `/past-events/` after.
- **New release** — add `src/content/albums/<slug>.md`, put the cover in
  `scripts/build-images.mjs` under `COVERS`, run `npm run images`.
- **New video** — append to `src/data/videos.ts` and add its thumbnail to
  `VIDEO_THUMBS` in the image script.

Commit and push; Cloudflare rebuilds.

## Checking it against the live site

While the old site is still up:

```bash
npm run build && npm run preview        # in one terminal
node scripts/smoke.mjs                  # functional checks
node scripts/measure.mjs                # layout diff, 1440px
node scripts/measure.mjs 375            # layout diff, phone
node scripts/compare.mjs                # screenshots into .compare/
node scripts/strip.mjs index 0 1500     # one viewable pair
```

## Deliberate differences from the old site

Everything else is a faithful copy; these were changed on purpose.

- **No contact form.** The Contacto page shows email, phone, WhatsApp and the
  social links instead. The old form posted to `admin-ajax.php`.
- **Typos fixed.** "Escúchala en Spotitfy / Spotity / Escúchalo es Spotify" all
  read "Spotify"; "Feria Nacioanl" → "Nacional"; "Aguas Calientes" →
  "Aguascalientes"; the duplicated *Flor de biznaga en concierto* line in the
  Bio discography list appears once.
- **Broken markup fixed.** `/js_albums/10-anos/` printed `"> 1.` and a raw MP3
  URL in its tracklist.
- **Video pages work.** The theme built its embed as
  `youtube.com/embed/watch?v=<ID>?autoplay=0`, which is not a valid URL — all
  seven `/js_videos/` pages had been showing a YouTube error.
- **Videos load on click.** Poster frames are local; the YouTube iframe is
  created only when someone presses play, and from `youtube-nocookie.com`.
- **Google+ share button removed.** The service shut down in 2019. WhatsApp
  replaces it.
- **Gallery covers** are cropped to a fixed ratio rather than whatever height
  the old masonry script happened to compute.
