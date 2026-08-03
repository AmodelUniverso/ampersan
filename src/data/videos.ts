/**
 * The seven entries from the Videos page, in their original order.
 *
 * The WordPress theme built its embed URL as
 * `youtube.com/embed/watch?v=<ID>?autoplay=0&...` — a malformed address with
 * two query strings and "watch" where the video id belongs. Every one of these
 * seven player pages has therefore been showing a YouTube error for years.
 * Storing the bare id here lets each page build a correct embed.
 */

export interface Video {
  slug: string;
  title: string;
  /** Key under /img for the poster frame. */
  thumb: string;
  provider: 'youtube' | 'vimeo';
  id: string;
  categories?: string[];
}

export const videos: Video[] = [
  {
    slug: 'ampersan-dolorosa-6-conejo',
    title: 'Ampersan / Dolorosa / 6 Conejo',
    thumb: 'videos/ampersan-dolorosa-6-conejo',
    provider: 'youtube',
    id: 'Pvu_yn9QVEM',
    categories: ['official video'],
  },
  {
    slug: 'ampersan-por-savia-content',
    title: 'Ampersan por Savia Content',
    thumb: 'videos/ampersan-por-savia-content',
    provider: 'youtube',
    id: 'iAzri4UpM54',
  },
  {
    slug: 'ampersan-cineamano-en-pva',
    title: 'Ampersan + Cineamano en PVA',
    thumb: 'videos/ampersan-cineamano-en-pva',
    provider: 'vimeo',
    id: '473744971',
  },
  {
    slug: 'ampersan-en-mbm-sessions',
    title: 'Ampersan en MBM Sessions',
    thumb: 'videos/ampersan-en-mbm-sessions',
    provider: 'youtube',
    id: 'oNTYxJ-QpIs',
  },
  {
    slug: 'tonati-video-lyric',
    title: 'Tonati (Video lyric)',
    thumb: 'videos/tonati-video-lyric',
    provider: 'youtube',
    id: 'yjvCf8QMYfo',
  },
  {
    slug: 'mujer-espiritu-english-subtitles',
    title: 'Mujer espíritu (English subtitles)',
    thumb: 'videos/mujer-espiritu-english-subtitles',
    provider: 'youtube',
    id: 'GHIRcKf_EUI',
  },
  {
    slug: 'baquine-video-oficial',
    title: 'Baquiné (Video Oficial)',
    thumb: 'videos/baquine-video-oficial',
    provider: 'youtube',
    id: 'kiAxE2xd174',
  },
];
