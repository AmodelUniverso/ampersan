import { defineCollection, z } from 'astro:content';

/** A "buy / listen" button: Spotify, iTunes, whatever the release links to. */
const link = z.object({
  text: z.string(),
  url: z.string().url(),
});

const albums = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    /** Position in the Música grid, lowest first. */
    order: z.number(),
    cover: z.string(),
    date: z.date(),
    /** The date exactly as the site printed it, e.g. "1 junio, 2017". */
    dateLabel: z.string(),
    artist: z.string().default('Ampersan'),
    producer: z.string().optional(),
    categories: z.array(z.string()).default([]),
    links: z.array(link).default([]),
    /** The single streamable track each release page offers. */
    preview: z.object({
      name: z.string(),
      audio: z.string(),
    }),
  }),
});

const events = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    date: z.date(),
    dateLabel: z.string(),
    time: z.string().optional(),
    location: z.string().optional(),
    venue: z.string().optional(),
    ticketUrl: z.string().url().optional(),
    ticketText: z.string().default('Tickets'),
    poster: z.string().optional(),
  }),
});

const photoAlbums = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    order: z.number(),
    cover: z.string(),
    /**
     * How many photos live under public/img/gallery/<slug>/. The files are
     * numbered 1..photoCount by scripts/build-images.mjs.
     */
    photoCount: z.number(),
  }),
});

export const collections = { albums, events, photoAlbums };
