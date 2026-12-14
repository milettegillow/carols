/**
 * Builds the favicon: a holly sprig with berries, as SVG plus a 32px PNG fallback.
 * Run with: npm run favicon
 */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
/** Holly leaf pointing along +x from the origin, about 30 units long. */
const HOLLY_LEAF =
  'M0 0 Q3 -5 7 -4 Q9 -9 13 -6 Q16 -11 20 -6 Q24 -9 26 -4 Q29 -3 31 0 Q29 3 26 4 Q24 9 20 6 Q16 11 13 6 Q9 9 7 4 Q3 5 0 0 Z';

const leaf = (angle: number, fill: string) =>
  `<g transform="rotate(${angle}) scale(0.95)"><path d="${HOLLY_LEAF}" fill="${fill}" stroke="#1f3d1c" stroke-width="1.2"/><path d="M1 0 L29 0" stroke="#1f3d1c" stroke-width="1.2"/></g>`;

const berry = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="5.2" fill="#b3202a" stroke="#6e1016" stroke-width="0.8"/><circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.4" fill="#f3e9d2" opacity="0.75"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <g transform="translate(32 36)">
    ${leaf(-150, '#3f6b3a')}
    ${leaf(-30, '#3f6b3a')}
    ${leaf(-90, '#2f5a2b')}
    ${berry(-5, 2)}
    ${berry(5, 2)}
    ${berry(0, 10)}
  </g>
</svg>
`;

await writeFile('public/favicon.svg', svg);
await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32).png({ compressionLevel: 9 }).toFile('public/favicon-32.png');
console.log('wrote public/favicon.svg and public/favicon-32.png');
