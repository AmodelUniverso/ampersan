/** Site-wide constants, transcribed from the WordPress menus and widgets. */

export const site = {
  name: 'Ampersan',
  url: 'https://ampersan.mx',
  description:
    'Ampersan, dúo mexicano galardonado por las Lunas del Auditorio 2019 en Música Tradicional. Mezcla ecléctica de rock, electrónica y música tradicional.',
  lang: 'es-MX',
  email: 'ampersanet@gmail.com',
  phone: '+521 55 41 36 76 88',
  /** Digits only, for tel: and wa.me links. */
  phoneDigits: '525541367688',
} as const;

/** The header menu, in its original order. */
export const nav = [
  { label: 'Bio', href: '/bio/' },
  { label: 'Música', href: '/discography/' },
  { label: 'Videos', href: '/videos/' },
  { label: 'Fotos', href: '/galeria/' },
  { label: 'Shows', href: '/events/' },
  { label: 'Contacto', href: '/contact/' },
] as const;

/** The six social profiles, in the order the theme rendered them. */
export const social = [
  { name: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/ampersan' },
  { name: 'YouTube', icon: 'youtube', url: 'https://www.youtube.com/channel/UCcwS1nwpoEg2HKgOv8eevdA' },
  { name: 'SoundCloud', icon: 'soundcloud', url: 'https://soundcloud.com/ampersan' },
  { name: 'Apple Music', icon: 'apple', url: 'https://itunes.apple.com/mx/artist/ampersan/id516506935' },
  { name: 'Instagram', icon: 'instagram', url: 'https://www.instagram.com/ampersan' },
  { name: 'Spotify', icon: 'spotify', url: 'https://open.spotify.com/artist/5A7ayYKcSsydP31DqS4vQW' },
] as const;

export type SocialIcon = (typeof social)[number]['icon'];
