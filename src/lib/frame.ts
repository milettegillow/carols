/**
 * Lays out the scrapbook frame. Every scrap gets a position, size, turn and mirror from a seeded random sequence, so
 * the frame is the same on every render but repeats of the same scrap never look alike.
 *
 * Sizes are in units of a CSS variable (the band or strip thickness), so one layout serves every screen width.
 */
import { SCRAPS, type ScrapName } from './scraps';

export interface FrameScrap {
  name: ScrapName;
  src: string;
  /** Offset along the band or strip, in units. For bands, from the centre line. */
  along: number;
  /** Offset across the band or strip, in units, measured from the page edge. */
  across: number;
  width: number;
  turn: number;
  flip: boolean;
}

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: () => number, lo: number, hi: number) => lo + (hi - lo) * r();
const ratio = (name: ScrapName) => SCRAPS[name].height / SCRAPS[name].width;

/** Picks from a list without repeating the previous pick. */
function picker(r: () => number, names: ScrapName[]) {
  let last: ScrapName | undefined;
  return () => {
    let name: ScrapName;
    do name = names[Math.floor(r() * names.length)]!;
    while (name === last && names.length > 1);
    last = name;
    return name;
  };
}

const BAND_SCRAPS: ScrapName[] = ['holly-spray', 'bell-holly', 'cherub-bells', 'holly-basket', 'roses', 'holly-sledge', 'angels', 'holly-spray', 'bell-holly'];
const STRIP_SCRAPS: ScrapName[] = ['holly-basket', 'holly-spray', 'bell-holly', 'angels', 'roses', 'cherub-bells', 'holly-sledge', 'holly-spray', 'bell-holly'];

/** Band thickness in units. Nothing in a band reaches past this from the page edge, turns included. */
export const BAND_DEPTH = 0.92;

/**
 * One edge-to-edge band: a back row hanging off the page edge and a front row staggered over its joins, so no page
 * shows through along the band. `across` is the scrap's near edge distance from the page edge (negative hangs off).
 */
export function band(seed: number, halfSpan: number): FrameScrap[] {
  const r = random(seed);
  const pick = picker(r, BAND_SCRAPS);
  // Back row hangs off the edge, middle row covers the back row's joins, front row sits at the band's inner limit.
  const rows: FrameScrap[][] = [[], [], []];
  for (const [row, start] of [[0, -halfSpan], [1, -halfSpan + 0.22], [2, -halfSpan + 0.45]] as const) {
    let along = start;
    while (along < halfSpan) {
      const name = pick();
      const width = row === 0 ? between(r, 0.95, 1.2) : row === 1 ? between(r, 0.75, 0.95) : between(r, 0.82, 1.05);
      const height = width * ratio(name);
      const across =
        row === 0 ? -height * between(r, 0.14, 0.3)
        : row === 1 ? between(r, 0.12, 0.22) - height * 0.3
        : Math.min(0.02, BAND_DEPTH - 0.12 - height - between(r, 0, 0.08));
      rows[row]!.push({ name, src: SCRAPS[name].src, along, across, width, turn: Math.round(between(r, -12, 12)), flip: r() < 0.5 });
      // The middle row is filler, so it is spaced well apart.
      along += width * (row === 1 ? between(r, 1.3, 1.5) : between(r, 0.44, 0.54));
    }
  }
  return rows.flat();
}

/** Strip thickness in units: nothing reaches further from the page edge than this, turns included. */
export const STRIP_DEPTH = 1.12;

/**
 * A side strip running down the page in a zigzag, each scrap overlapping the one above by about 40 percent and
 * hanging partly off the page edge. `along` is the top edge, in units from the page top.
 */
export function strip(seed: number, length: number): FrameScrap[] {
  const r = random(seed);
  const pick = picker(r, STRIP_SCRAPS);
  const out: FrameScrap[] = [];
  // Two staggered columns: the second, a little smaller and nearer the page edge, covers the first one's joins.
  for (const column of [0, 1]) {
    let along = column === 0 ? between(r, 0.1, 0.3) : between(r, 0.5, 0.7);
    let zig = column === 1;
    while (along < length) {
      const name = pick();
      const width = column === 0 ? between(r, 1.15, 1.45) : between(r, 1.0, 1.25);
      const height = width * ratio(name);
      // Far edge stays within 0.95 units of the page edge; the turn adds at most about 0.15.
      const across = 0.95 - width - (zig ? between(r, 0.12, 0.25) : between(r, 0, 0.08)) - (column === 1 ? 0.1 : 0);
      out.push({ name, src: SCRAPS[name].src, along, across, width, turn: Math.round(between(r, -12, 12)), flip: r() < 0.5 });
      // The second column only covers the first one's joins, so it is spaced well apart.
      along += Math.max(0.4, height * (column === 1 ? between(r, 1.35, 1.55) : between(r, 0.55, 0.65)));
      zig = !zig;
    }
  }
  return out;
}
