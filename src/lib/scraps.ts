/** Victorian scraps in public/scraps, cut out on transparent backgrounds. Sources in CREDITS.md. */
export const SCRAPS = {
  angels: { src: '/scraps/angels.webp', width: 388, height: 279 },
  'angel-violin': { src: '/scraps/angel-violin.webp', width: 200, height: 261 },
  'angel-harp': { src: '/scraps/angel-harp.webp', width: 199, height: 272 },
  'bell-holly': { src: '/scraps/bell-holly.webp', width: 440, height: 231 },
  'cherub-bells': { src: '/scraps/cherub-bells.webp', width: 460, height: 270 },
  'father-christmas': { src: '/scraps/father-christmas.webp', width: 300, height: 396 },
  'holly-basket': { src: '/scraps/holly-basket.webp', width: 440, height: 285 },
  'holly-sledge': { src: '/scraps/holly-sledge.webp', width: 380, height: 214 },
  'holly-spray': { src: '/scraps/holly-spray.webp', width: 420, height: 255 },
  robin: { src: '/scraps/robin.webp', width: 320, height: 351 },
  roses: { src: '/scraps/roses.webp', width: 400, height: 263 },
} as const;

export type ScrapName = keyof typeof SCRAPS;
