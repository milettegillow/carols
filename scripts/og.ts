/**
 * Builds public/og.png, the 1200x630 link preview image.
 * Text is drawn as vector outlines from Playfair Display (downloaded from Google Fonts at run time
 * and cached), because sharp's SVG renderer cannot load web fonts.
 * Run with: npm run og
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import opentype from 'opentype.js';
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;
const OXBLOOD = '#2a0a0e';
const CREAM = '#f3e9d2';
const GOLD = '#c9a54a';
const CACHE = 'node_modules/.cache/og';

async function playfair(weight: number): Promise<opentype.Font> {
  const file = `${CACHE}/playfair-${weight}.ttf`;
  if (!existsSync(file)) {
    // A plain User-Agent makes Google Fonts serve TrueType, which opentype.js can read.
    const css = await fetch(`https://fonts.googleapis.com/css2?family=Playfair+Display:wght@${weight}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    }).then((r) => r.text());
    const url = css.match(/url\((https:[^)]+\.ttf)\)/)?.[1];
    if (!url) throw new Error('Could not find the Playfair Display TrueType URL');
    await mkdir(CACHE, { recursive: true });
    await writeFile(file, Buffer.from(await fetch(url).then((r) => r.arrayBuffer())));
  }
  const buf = await readFile(file);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

/** Text as an SVG path, centred on x. */
function centredText(font: opentype.Font, text: string, size: number, y: number, fill: string): string {
  const width = font.getAdvanceWidth(text, size);
  const path = font.getPath(text, WIDTH / 2 - width / 2, y, size);
  return `<path d="${path.toPathData(2)}" fill="${fill}"/>`;
}

const display = await playfair(400);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <rect width="100%" height="100%" fill="${OXBLOOD}"/>
  <rect x="28" y="28" width="${WIDTH - 56}" height="${HEIGHT - 56}" fill="none" stroke="${GOLD}" stroke-width="2"/>
  <rect x="38" y="38" width="${WIDTH - 76}" height="${HEIGHT - 76}" fill="none" stroke="${GOLD}" stroke-width="1" stroke-dasharray="10 7"/>
  ${centredText(display, 'Which carol?', 132, 340, CREAM)}
  ${centredText(display, 'carols.milettegillow.com', 38, 470, GOLD)}
</svg>`;

type Scrap = { file: string; width: number; left: number; top: number; turn: number; flop?: boolean };
const scraps: Scrap[] = [
  { file: 'public/scraps/holly-spray.webp', width: 230, left: -10, top: -14, turn: -8 },
  { file: 'public/scraps/holly-basket.webp', width: 210, left: 150, top: -4, turn: 6 },
  { file: 'public/scraps/cherub-bells.webp', width: 230, left: WIDTH / 2 - 115, top: -10, turn: -3 },
  { file: 'public/scraps/holly-spray.webp', width: 210, left: WIDTH - 360, top: -16, turn: 5, flop: true },
  { file: 'public/scraps/bell-holly.webp', width: 230, left: WIDTH - 225, top: -2, turn: 8 },
  { file: 'public/scraps/roses.webp', width: 200, left: 120, top: HEIGHT - 118, turn: 7 },
  { file: 'public/scraps/robin.webp', width: 165, left: 22, top: HEIGHT - 190, turn: -6 },
  { file: 'public/scraps/bell-holly.webp', width: 200, left: WIDTH - 330, top: HEIGHT - 110, turn: -8 },
  { file: 'public/scraps/father-christmas.webp', width: 145, left: WIDTH - 172, top: HEIGHT - 200, turn: 5 },
];

const layers: sharp.OverlayOptions[] = [];
for (const scrap of scraps) {
  if (!existsSync(scrap.file)) {
    console.warn(`skipping missing scrap ${scrap.file}`);
    continue;
  }
  let image = sharp(scrap.file).resize({ width: scrap.width });
  if (scrap.flop) image = image.flop();
  const turned = await image.rotate(scrap.turn, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const { width = 0, height = 0 } = await sharp(turned).metadata();
  // Soft shadow: the scrap's alpha, blackened and blurred, offset down and right.
  const shadow = await sharp(turned)
    .ensureAlpha()
    .linear([0, 0, 0, 0.5], [0, 0, 0, 0])
    .blur(3)
    .png()
    .toBuffer();
  // Composite onto a padded canvas so scraps may hang off the edge of the image.
  const pad = 40;
  const piece = await sharp({ create: { width: width + pad * 2, height: height + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: shadow, left: pad + 1, top: pad + 3 },
      { input: turned, left: pad, top: pad },
    ])
    .png()
    .toBuffer();
  const left = Math.round(scrap.left - pad + (scrap.width - width) / 2);
  const top = Math.round(scrap.top - pad);
  // Crop whatever hangs off the image.
  const x0 = Math.max(0, -left), y0 = Math.max(0, -top);
  const w = Math.min(width + pad * 2 - x0, WIDTH - Math.max(0, left));
  const h = Math.min(height + pad * 2 - y0, HEIGHT - Math.max(0, top));
  if (w <= 0 || h <= 0) continue;
  const input = await sharp(piece).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
  layers.push({ input, left: Math.max(0, left), top: Math.max(0, top) });
}

await sharp(Buffer.from(svg)).composite(layers).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile('public/og.png');
console.log('wrote public/og.png');
