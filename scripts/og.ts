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

type Scrap = { file: string; width: number; left: number; top: number; flop?: boolean };
const scraps: Scrap[] = [
  { file: 'public/scraps/holly-corner.webp', width: 210, left: 30, top: 30 },
  { file: 'public/scraps/holly-corner.webp', width: 210, left: WIDTH - 30 - 210, top: 30, flop: true },
  { file: 'public/scraps/robin.webp', width: 210, left: WIDTH - 60 - 210, top: HEIGHT - 60 - 145 },
];

const layers: sharp.OverlayOptions[] = [];
for (const scrap of scraps) {
  if (!existsSync(scrap.file)) {
    console.warn(`skipping missing scrap ${scrap.file}`);
    continue;
  }
  let image = sharp(scrap.file).resize({ width: scrap.width });
  if (scrap.flop) image = image.flop();
  layers.push({ input: await image.png().toBuffer(), left: scrap.left, top: scrap.top });
}

await sharp(Buffer.from(svg)).composite(layers).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile('public/og.png');
console.log('wrote public/og.png');
