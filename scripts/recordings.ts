/**
 * Writes RECORDINGS.md in the repo root from src/data/carols.ts.
 * Run with: npm run recordings
 */
import { writeFile } from 'node:fs/promises';
import { carols } from '../src/data/carols';
import { displayTitle } from '../src/lib/format';

const withVideo = carols.filter((c) => c.youtubeId);
const missing = carols.filter((c) => !c.youtubeId);

const label = (c: (typeof carols)[number]) => (c.choir ? `${displayTitle(c)} - ${c.choir}` : displayTitle(c));
const url = (c: (typeof carols)[number]) =>
  `https://www.youtube.com/watch?v=${c.youtubeId}${c.start ? `&t=${c.start}s` : ''}`;

const lines = [
  '# Recordings',
  '',
  ...withVideo.map((c, i) => `${i + 1}. [${label(c)}](${url(c)})`),
  ...(missing.length ? ['', '## Missing', '', ...missing.map((c) => `- ${displayTitle(c)}`)] : []),
  '',
];

await writeFile('RECORDINGS.md', lines.join('\n'));
console.log(`wrote RECORDINGS.md: ${withVideo.length} recordings, ${missing.length} missing`);
