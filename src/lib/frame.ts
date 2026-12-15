/**
 * Lays out the scrapbook frame: a band of scraps of fixed depth along each edge of the page (top and bottom only on
 * phones). The layout is seeded from the page width, so everyone sees the same frame at a given width.
 *
 * Corners are placed first, each with a feature scrap. Each edge is then filled between its two corners by walking
 * the perimeter (top left to right, down the right, along the bottom right to left, up the left), drawing scraps from
 * a shuffled deck. Each scrap's outline reaches into the one before it by 10 - 20% of the smaller one's length along
 * the edge, measured on their silhouettes (see the profiles in data/scraps), and the overlaps and sizes are stretched
 * within their limits so every edge ends exactly at its corners.
 */
import { FRAME_SCRAPS, PROFILE_BANDS, SCRAPS, type ScrapName } from '../data/scraps';

export type Edge = 'top' | 'right' | 'bottom' | 'left';

export interface Placed {
  /** Position along the perimeter path. */
  index: number;
  name: ScrapName;
  edge: Edge;
  corner: boolean;
  /** Unrotated box, in page pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees. */
  turn: number;
  flip: boolean;
  z: number;
}

export interface FrameOptions {
  width: number;
  height: number;
  /** Top and bottom band depth. */
  bandDepth: number;
  /** Side band depth, or 0 for none. */
  sideDepth: number;
}

/** How far in from its edge a scrap may reach, as a multiple of the band depth. The page keeps this much clear. */
export const REACH = 1.22;
/** Opaque size across the band, as a share of its depth. */
const SIZE = [0.85, 1.15] as const;
/** How far each outline reaches into the next, as a share of the smaller one's length along the edge. */
const OVERLAP = [0.1, 0.2] as const;
const TURN = 8;
/** Largest offset across the band, as a share of its depth. */
const OFFSET = 0.1;
/** The same image never appears within this many places of itself along the path. */
const SPACING = 4;
/** How many eligible cards the deck looks at to find the one that fits best against the scrap before and its edge. */
const LOOKAHEAD = 5;
/**
 * A scrap whose outline sits further in from its outer side than this, on average, is left for another edge: on the
 * bottom edge the holly sprays and roses arch over empty space where their stems taper away.
 */
const SPARSE = 0.145;
/** How long a stretch, in band depths, is left before each end corner to be fitted exactly. */
const TAIL = 7;
/** Overlap share and size the fitting aims for, within the limits: towards the full end, so the frame stays dense. */
const AIM = { share: 0.19, scale: 1.1 };

type Rand = () => number;

function random(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Rand, lo: number, hi: number) => lo + r() * (hi - lo);

function shuffle<T>(r: Rand, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const isFeature = (name: ScrapName) => SCRAPS[name].kind === 'feature';
const horizontal = (edge: Edge) => edge === 'top' || edge === 'bottom';

/** Every scrap once, in a shuffled order, before any repeats; then a fresh shuffle. */
class Deck {
  private cards: ScrapName[] = [];
  constructor(private r: Rand) {
    this.refill();
  }
  private refill() {
    this.cards.push(...shuffle(this.r, FRAME_SCRAPS));
  }
  /**
   * Take one of the first few cards that pass `ok`, the one `rank` scores lowest, shuffling in a fresh deck behind
   * if none pass. Looking only a few cards ahead keeps to the deck's order, so every scrap still comes up in turn.
   */
  take(ok: (name: ScrapName) => boolean, rank: (name: ScrapName) => number): ScrapName {
    for (let round = 0; round < 3; round++) {
      const eligible = this.cards.filter(ok).slice(0, LOOKAHEAD);
      if (eligible.length) {
        const scores = eligible.map(rank);
        const best = eligible[scores.indexOf(Math.min(...scores))]!;
        this.cards.splice(this.cards.indexOf(best), 1);
        return best;
      }
      this.refill();
    }
    return this.cards.shift()!;
  }
  remove(name: ScrapName) {
    const i = this.cards.indexOf(name);
    if (i >= 0) this.cards.splice(i, 1);
  }
  /** Swap the top card with one of the next few, for another try at an edge. */
  nudge(k: number) {
    const j = 1 + (k % 3);
    if (j < this.cards.length) [this.cards[0], this.cards[j]] = [this.cards[j]!, this.cards[0]!];
  }
  /** Put back cards that were drawn but not used, in the order they came out. */
  putBack(names: ScrapName[]) {
    this.cards.unshift(...names);
  }
}

/**
 * A scrap seen from one edge: `start` and `length` along the direction of travel, `inset` (its outer side's distance
 * in from the page edge, negative when it runs off the page) and `depth` across.
 */
interface Span {
  name: ScrapName;
  flip: boolean;
  edge: Edge;
  start: number;
  length: number;
  inset: number;
  depth: number;
}

function span(p: Placed, edge: Edge, page: Page): Span {
  const base = { name: p.name, flip: p.flip, edge };
  if (edge === 'top') return { ...base, start: p.x, length: p.width, inset: p.y, depth: p.height };
  if (edge === 'bottom') return { ...base, start: page.width - p.x - p.width, length: p.width, inset: page.height - p.y - p.height, depth: p.height };
  if (edge === 'right') return { ...base, start: p.y, length: p.height, inset: page.width - p.x - p.width, depth: p.width };
  return { ...base, start: page.height - p.y - p.height, length: p.height, inset: p.x, depth: p.width };
}

/**
 * Where a scrap's outline starts and ends along the direction of travel, in pixels from its start, at a distance
 * `at` in from the page edge. Null where the scrap has nothing opaque.
 */
function outline(s: Span, at: number): [number, number] | null {
  const u = (at - s.inset) / s.depth;
  if (u < 0 || u >= 1) return null;
  const { left, right, top, bottom } = SCRAPS[s.name];
  const band = (share: number) => Math.min(PROFILE_BANDS - 1, Math.floor(share * PROFILE_BANDS));
  let back: number, front: number;
  if (s.edge === 'top' || s.edge === 'bottom') {
    // Rows, counted from the image top; the bottom edge looks up from below and travels right to left.
    const row = band(s.edge === 'top' ? u : 1 - u);
    const l = left[row]!, r = right[row]!;
    if (l < 0) return null;
    // Mirrored, and travelling right to left, each flip swaps the image's sides.
    const swap = s.flip !== (s.edge === 'bottom');
    [back, front] = swap ? [1 - r, 1 - l] : [l, r];
  } else {
    // Columns, counted from the image left; the right edge looks in from the right and travels down.
    const inFromLeft = s.edge === 'left' ? u : 1 - u;
    const col = band(s.flip ? 1 - inFromLeft : inFromLeft);
    const t = top[col]!, b = bottom[col]!;
    if (t < 0) return null;
    [back, front] = s.edge === 'right' ? [t, b] : [1 - b, 1 - t];
  }
  return [back * s.length, front * s.length];
}

/**
 * How much of `a`'s box overlapping `b`'s is empty: how close the two outlines come, across the depth they share,
 * when their boxes just touch. Boxes overlapping by this much plus the wanted overlap make the outlines overlap by
 * that much.
 */
function slack(a: Span, b: Span): number {
  const lo = Math.max(a.inset, b.inset);
  const hi = Math.min(a.inset + a.depth, b.inset + b.depth);
  const gaps: number[] = [];
  for (let k = 0; k < 32; k++) {
    const at = lo + ((hi - lo) * (k + 0.5)) / 32;
    const fa = outline(a, at);
    const fb = outline(b, at);
    if (fa && fb) gaps.push(a.length - fa[1] + fb[0]);
  }
  if (!gaps.length) return 0;
  // The third closest, so the outlines overlap across a few rows, not at one leaf tip that a turn could lift away.
  gaps.sort((x, y) => x - y);
  return gaps[Math.min(2, gaps.length - 1)]!;
}

/**
 * How badly two outlines fit together when overlapped by the aimed share: the bare gap left between them, summed
 * across the depth they share. Lower is better.
 */
function wedge(a: Span, b: Span): number {
  const lo = Math.max(a.inset, b.inset);
  const hi = Math.min(a.inset + a.depth, b.inset + b.depth);
  const rows: number[] = [];
  for (let k = 0; k < 24; k++) {
    const at = lo + ((hi - lo) * (k + 0.5)) / 24;
    const fa = outline(a, at);
    const fb = outline(b, at);
    rows.push(fa && fb ? a.length - fa[1] + fb[0] : Math.min(a.length, b.length));
  }
  const reach = Math.min(...rows) + AIM.share * Math.min(a.length, b.length);
  return rows.reduce((sum, c) => sum + Math.max(0, c - reach) ** 2, 0) / Math.min(a.length, b.length) ** 2;
}

/** How far a scrap's outline sits in from its outer side on an edge, on average across its middle: lower is fuller. */
function outerGap(name: ScrapName, edge: Edge, flip: boolean): number {
  const key = `${name} ${edge} ${flip}`;
  let gap = outerGaps.get(key);
  if (gap === undefined) outerGaps.set(key, (gap = measureOuterGap(name, edge, flip)));
  return gap;
}
const outerGaps = new Map<string, number>();

function measureOuterGap(name: ScrapName, edge: Edge, flip: boolean): number {
  const { left, right, top, bottom } = SCRAPS[name];
  const middle = (list: readonly number[]) => list.slice(4, -4).map((v) => (v < 0 ? 1 : v));
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  if (edge === 'top') return mean(middle(top));
  if (edge === 'bottom') return mean(middle(bottom).map((v) => 1 - v));
  // The left edge's outer side is the image's left, or its right when mirrored; the other way round on the right.
  const fromLeft = (edge === 'left') !== flip;
  return mean(fromLeft ? middle(left) : middle(right).map((v) => 1 - v));
}

/** A drawn scrap, before its run is fitted: size across the band and offset out from it, as shares of the depth. */
interface Card {
  name: ScrapName;
  size: number;
  outset: number;
  flip: boolean;
  turn: number;
}

/** A card at its natural size, seen from its edge. */
function cardSpan(c: Card, edge: Edge, depth: number, scale = 1): Span {
  const across = c.size * scale * depth;
  return { name: c.name, flip: c.flip, edge, start: 0, length: along(c.name, edge, across), inset: -c.outset * depth, depth: across };
}

/** Opaque length of a scrap along its edge, given its opaque length across it. */
function along(name: ScrapName, edge: Edge, across: number) {
  const { aspect } = SCRAPS[name];
  return horizontal(edge) ? across * aspect : across / aspect;
}

interface Fit {
  scale: number;
  /** Overlap of the boxes at each join, in pixels: corner and first card, between cards, last card and corner. */
  overlaps: number[];
}

/** Scales a run may take, shared by every run so the joins can be worked out once each. */
const SCALES = Array.from({ length: 27 }, (_, k) => 0.74 + k * 0.02);

/**
 * Fits runs of cards drawn for one edge into the gap between its corners. One scale applies to the whole run,
 * keeping every card within its size limits, and one overlap share to every join, then nudged per join.
 */
class Fitter {
  private joins = new Map<number, { min: number; slack: number }>();
  constructor(
    private cards: Card[],
    private edge: Edge,
    private depth: number,
    private from: Span,
    private to: Span,
  ) {}

  private span(i: number, scale: number): Span {
    if (i < 0) return this.from;
    if (i >= this.cards.length) return this.to;
    return cardSpan(this.cards[i]!, this.edge, this.depth, scale);
  }

  /** The join between card `i` (or the start corner, at -1) and the next card, or the end corner if `last`. */
  private join(i: number, last: boolean, k: number) {
    const key = ((i + 1) * 2 + (last ? 1 : 0)) * SCALES.length + k;
    let j = this.joins.get(key);
    if (!j) {
      const scale = SCALES[k]!;
      const a = this.span(i, scale);
      const b = last ? this.to : this.span(i + 1, scale);
      j = { min: Math.min(a.length, b.length), slack: slack(a, b) };
      this.joins.set(key, j);
    }
    return j;
  }

  /** Whether `n` cards could ever fill the gap, and if not whether more cards would only be worse. */
  reach(n: number): 'short' | 'ok' | 'long' {
    const run = this.cards.slice(0, n);
    const natural = run.reduce((a, c) => a + along(c.name, this.edge, c.size * this.depth), 0);
    const gap = this.to.start - (this.from.start + this.from.length);
    if (natural * (SIZE[1] / Math.min(...run.map((c) => c.size))) < gap) return 'short';
    if (natural * (SIZE[0] / Math.max(...run.map((c) => c.size))) * 0.6 > gap) return 'long';
    return 'ok';
  }

  /** Fit the first `n` cards, or null if they cannot fill the gap. */
  fit(r: Rand, n: number): Fit | null {
    const run = this.cards.slice(0, n);
    const lo = Math.max(...run.map((c) => SIZE[0] / c.size));
    const hi = Math.min(...run.map((c) => SIZE[1] / c.size));
    if (lo > hi) return null;
    const gap = this.to.start - (this.from.start + this.from.length);
    const natural = run.reduce((a, c) => a + along(c.name, this.edge, c.size * this.depth), 0);
    let best: { k: number; share: number; score: number } | null = null;
    for (let k = 0; k < SCALES.length; k++) {
      const scale = SCALES[k]!;
      if (scale < lo || scale > hi) continue;
      let slacks = 0;
      let mins = 0;
      for (let i = 0; i <= n; i++) {
        const j = this.join(i - 1, i === n, k);
        slacks += j.slack;
        mins += j.min;
      }
      const share = (natural * scale - gap - slacks) / mins;
      if (share < OVERLAP[0] + 0.01 || share > OVERLAP[1] - 0.01) continue;
      const score = Math.abs(scale - AIM.scale) * 2 + Math.abs(share - AIM.share) * 4;
      if (!best || score < best.score) best = { k, share, score };
    }
    const joins = (k: number) => Array.from({ length: n + 1 }, (_, i) => this.join(i - 1, i === n, k));
    if (!best) return null;
    const { k, share } = best as { k: number; share: number };
    const js = joins(k);
    // Nudge each join, keeping the total overlap the same so the run still ends exactly at the corner.
    const weight = js.reduce((a, j) => a + j.min, 0);
    let jitter = js.map(() => between(r, -0.03, 0.03));
    const mean = jitter.reduce((a, d, i) => a + d * js[i]!.min, 0) / weight;
    jitter = jitter.map((d) => d - mean);
    let shares = jitter.map((d) => share + d);
    if (shares.some((s) => s < OVERLAP[0] || s > OVERLAP[1])) shares = js.map(() => share);
    return { scale: SCALES[k]!, overlaps: shares.map((s, i) => s * js[i]!.min + js[i]!.slack) };
  }
}

interface Page {
  width: number;
  height: number;
}

/** Put a scrap against an edge, its outer side `outset` pixels beyond it. */
function pin(p: Placed, edge: Edge, outset: number, page: Page) {
  if (edge === 'top') p.y = -outset;
  if (edge === 'bottom') p.y = page.height + outset - p.height;
  if (edge === 'left') p.x = -outset;
  if (edge === 'right') p.x = page.width + outset - p.width;
}

/** Half the size of a scrap's rotated box on each axis. */
function extent(p: Placed) {
  const a = (Math.abs(p.turn) * Math.PI) / 180;
  return { x: (p.width * Math.cos(a) + p.height * Math.sin(a)) / 2, y: (p.width * Math.sin(a) + p.height * Math.cos(a)) / 2 };
}

/** Push a scrap back towards its edge until its rotated box reaches in no further than `limit`. */
function clamp(p: Placed, edge: Edge, limit: number, page: Page) {
  const e = extent(p);
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  if (edge === 'top') p.y -= Math.max(0, cy + e.y - limit);
  if (edge === 'bottom') p.y += Math.max(0, page.height - limit - (cy - e.y));
  if (edge === 'left') p.x -= Math.max(0, cx + e.x - limit);
  if (edge === 'right') p.x += Math.max(0, page.width - limit - (cx - e.x));
}

/** The scrap's box on the page, ignoring rotation's corners: centre, half sizes and turn in radians. */
function frame(p: Placed) {
  return { cx: p.x + p.width / 2, cy: p.y + p.height / 2, hw: p.width / 2, hh: p.height / 2, t: (p.turn * Math.PI) / 180 };
}

/** Does a page point fall inside the scrap's silhouette, as traced by its row and column profiles, grown by `grow` pixels? */
function covers(p: Placed, f: ReturnType<typeof frame>, px: number, py: number, grow = 0): boolean {
  const dx = px - f.cx;
  const dy = py - f.cy;
  const c = Math.cos(f.t);
  const s = Math.sin(f.t);
  let u = (dx * c + dy * s + f.hw) / p.width;
  const v = (-dx * s + dy * c + f.hh) / p.height;
  const margin = grow / Math.min(p.width, p.height);
  if (u < -margin || u >= 1 + margin || v < -margin || v >= 1 + margin) return false;
  if (p.flip) u = 1 - u;
  const { left, right, top, bottom } = SCRAPS[p.name];
  const gu = grow / p.width;
  const gv = grow / p.height;
  const inRow = (row: number) => row >= 0 && row < PROFILE_BANDS && left[row]! >= 0 && u >= left[row]! - gu && u <= right[row]! + gu;
  const inCol = (col: number) => col >= 0 && col < PROFILE_BANDS && top[col]! >= 0 && v >= top[col]! - gv && v <= bottom[col]! + gv;
  const row = Math.floor(v * PROFILE_BANDS);
  const col = Math.floor(u * PROFILE_BANDS);
  if (!grow) return inRow(row) && inCol(col);
  // Grown, a point may also be just past a neighbouring row or column band.
  const rows = [Math.floor((v - gv) * PROFILE_BANDS), row, Math.floor((v + gv) * PROFILE_BANDS)];
  const cols = [Math.floor((u - gu) * PROFILE_BANDS), col, Math.floor((u + gu) * PROFILE_BANDS)];
  return rows.some(inRow) && cols.some(inCol);
}

/**
 * Do two scraps' silhouettes overlap, at `least` points sampled every `step` pixels where their rotated boxes meet?
 * Growing the silhouettes by `grow` pixels catches slivers the sampling would step over.
 */
function touches(a: Placed, b: Placed, least: number, step: number, grow = 0): boolean {
  const fa = frame(a);
  const fb = frame(b);
  const bounds = (p: Placed) => {
    const e = extent(p);
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    return [cx - e.x - grow, cy - e.y - grow, cx + e.x + grow, cy + e.y + grow] as const;
  };
  const A = bounds(a);
  const B = bounds(b);
  const x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), y1 = Math.min(A[3], B[3]);
  let found = 0;
  for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) if (covers(a, fa, x, y, grow) && covers(b, fb, x, y, grow) && ++found >= least) return true;
  return false;
}

/**
 * How empty a scrap's box is towards one of its corners (left or right, top or bottom), once mirrored or not: how
 * far in its outline starts along the nearest few rows and columns.
 */
function sparseness(name: ScrapName, left: boolean, top: boolean, flip: boolean): number {
  const s = SCRAPS[name];
  const near = (list: readonly number[], fromStart: boolean) => (fromStart ? list.slice(0, 5) : list.slice(-5)).map((v) => (v < 0 ? 1 : v));
  const fromLeft = left !== flip;
  // Along the rows nearest the top or bottom: the outline's distance in from the left or right side.
  const rows = near(fromLeft ? s.left : s.right, top).map((v) => (fromLeft ? v : 1 - v));
  // Along the columns nearest the side: the outline's distance in from the top or bottom.
  const cols = near(top ? s.top : s.bottom, fromLeft).map((v) => (top ? v : 1 - v));
  return [...rows, ...cols].reduce((a, b) => a + b, 0);
}

function attempt(options: FrameOptions, seed: number): Placed[] | null {
  const { width, height, bandDepth, sideDepth } = options;
  const page = { width, height };
  const sides = sideDepth > 0;
  const r = random(seed);
  const deck = new Deck(r);
  const depthOf = (edge: Edge) => (horizontal(edge) ? bandDepth : sideDepth);

  // Corners first: top left, top right, bottom right, bottom left.
  const cornerNames = shuffle(r, FRAME_SCRAPS.filter(isFeature)).slice(0, 4);
  cornerNames.forEach((name) => deck.remove(name));
  const corners = cornerNames.map((name, i): Placed => {
    const across = bandDepth * between(r, SIZE[0], SIZE[1]);
    const p: Placed = { index: 0, name, edge: i < 2 ? 'top' : 'bottom', corner: true, x: 0, y: 0, width: across * SCRAPS[name].aspect, height: across, turn: between(r, -TURN, TURN), flip: r() < 0.5, z: 3 };
    // A corner scrap faces its fuller side into the page corner, so the corner itself is never bare.
    p.flip = sparseness(name, i === 0 || i === 3, i < 2, true) < sparseness(name, i === 0 || i === 3, i < 2, false);
    pin(p, i === 0 || i === 3 ? 'left' : 'right', between(r, 0, OFFSET) * (sides ? sideDepth : bandDepth), page);
    pin(p, p.edge, between(r, 0, OFFSET) * bandDepth, page);
    // Settle the corner before the edges are fitted to it. It only has to stay inside its band's reach: the content
    // starts below the top band and above the bottom one, so a corner can run along the band past the side's reach.
    clamp(p, p.edge, REACH * bandDepth - 2, page);
    return p;
  });
  const [tl, tr, br, bl] = corners as [Placed, Placed, Placed, Placed];

  const edges: { edge: Edge; from: Placed; to: Placed }[] = sides
    ? [
        { edge: 'top', from: tl, to: tr },
        { edge: 'right', from: tr, to: br },
        { edge: 'bottom', from: br, to: bl },
        { edge: 'left', from: bl, to: tl },
      ]
    : [
        { edge: 'top', from: tl, to: tr },
        { edge: 'bottom', from: br, to: bl },
      ];

  const path: Placed[] = [];
  for (const [e, { edge, from, to }] of edges.entries()) {
    const closing = sides && e === edges.length - 1;
    if (path[path.length - 1] !== from) path.push(from);
    const depth = depthOf(edge);
    const fromSpan = span(from, edge, page);
    const toSpan = span(to, edge, page);
    // What follows this edge on the path: its end corner, then (where the path loops) the start of the path.
    const after = [to.name, ...(closing ? path.slice(1, SPACING).map((p) => p.name) : []), ...(!sides && e === 0 ? [br.name] : [])];

    const flat = horizontal(edge);
    /** Draw the next card to follow `behind`, after the names in `seq`. */
    const drawCard = (seq: ScrapName[], behind: Span): Card => {
      const prev = seq[seq.length - 1]!;
      const recent = seq.slice(-SPACING);
      const size = between(r, 0.92, 1.08);
      const outset = between(r, 0.03, OFFSET);
      const mirror = r() < 0.5;
      // Mirrored at random, unless only the other way round keeps the scrap's fuller side against the edge.
      const flipFor = (n: ScrapName) => (outerGap(n, edge, mirror) > SPARSE && outerGap(n, edge, !mirror) <= SPARSE ? !mirror : mirror);
      const name = deck.take(
        (n) => !recent.includes(n) && !(isFeature(n) && isFeature(prev)) && outerGap(n, edge, flipFor(n)) <= SPARSE,
        (n) => wedge(behind, cardSpan({ name: n, size, outset, flip: flipFor(n), turn: 0 }, edge, depth)) + outerGap(n, edge, flipFor(n)),
      );
      return { name, size, outset, flip: flipFor(name), turn: between(r, -TURN, TURN) };
    };
    /** Put a card on the page at a distance along the edge. */
    const place = (card: Card, scale: number, pos: number): Placed => {
      const across = card.size * scale * depth;
      const length = along(card.name, edge, across);
      const p: Placed = { index: 0, name: card.name, edge, corner: false, x: 0, y: 0, width: flat ? length : across, height: flat ? across : length, turn: card.turn, flip: card.flip, z: 1 };
      if (edge === 'top') p.x = pos;
      if (edge === 'bottom') p.x = width - pos - length;
      if (edge === 'right') p.y = pos;
      if (edge === 'left') p.y = height - pos - length;
      pin(p, edge, card.outset * depth, page);
      return p;
    };

    // On a long edge, lay cards one after another at the aimed overlap, up to a stretch before the end corner.
    let lead = fromSpan;
    while (toSpan.start - (lead.start + lead.length) > TAIL * depth) {
      const card = drawCard(path.map((p) => p.name), lead);
      const scale = Math.min(SIZE[1] / card.size, Math.max(SIZE[0] / card.size, AIM.scale));
      const next = cardSpan(card, edge, depth, scale);
      const share = AIM.share + between(r, -0.02, 0.02);
      const p = place(card, scale, lead.start + lead.length - share * Math.min(lead.length, next.length) - slack(lead, next));
      path.push(p);
      lead = span(p, edge, page);
    }

    // Then draw more cards than can fill the rest, and use the run that fits it exactly closest to its aimed size.
    const gap = toSpan.start - (lead.start + lead.length);
    const most = Math.max(2, Math.ceil(gap / (depth * 0.45)) + 2);
    const before = path.map((p) => p.name);
    const draw = () => {
      const drawn: Card[] = [];
      for (let i = 0; i < most; i++) {
        const last = drawn[drawn.length - 1];
        drawn.push(drawCard([...before, ...drawn.map((c) => c.name)], last ? cardSpan(last, edge, depth) : lead));
      }
      const fitter = new Fitter(drawn, edge, depth, lead, toSpan);
      let chosen: { n: number; fit: Fit } | null = null;
      for (let n = 1; n <= drawn.length; n++) {
        const reach = fitter.reach(n);
        if (reach === 'short') continue;
        if (reach === 'long') break;
        const run = drawn.slice(0, n);
        // The run ends on a filler, next to the corner, and keeps its spacing from what follows.
        if (isFeature(run[n - 1]!.name)) continue;
        const tail = [...run.map((c) => c.name), ...after];
        if (!run.every((c, i) => !tail.slice(i + 1, i + 1 + SPACING).includes(c.name))) continue;
        const f = fitter.fit(r, n);
        if (f && (!chosen || Math.abs(f.scale - AIM.scale) < Math.abs(chosen.fit.scale - AIM.scale))) chosen = { n, fit: f };
      }
      if (chosen) return { drawn, chosen };
      deck.putBack(drawn.map((c) => c.name));
      return null;
    };
    // If no run fits, swap the next few cards about a little and draw again.
    let result = draw();
    for (let tries = 1; !result && tries < 6; tries++) {
      deck.nudge(tries);
      result = draw();
    }
    if (!result) return null;
    const { drawn, chosen } = result;
    deck.putBack(drawn.slice(chosen.n).map((c) => c.name));

    let pos = lead.start + lead.length - chosen.fit.overlaps[0]!;
    for (const [i, card] of drawn.slice(0, chosen.n).entries()) {
      const p = place(card, chosen.fit.scale, pos);
      path.push(p);
      pos += (flat ? p.width : p.height) - chosen.fit.overlaps[i + 1]!;
    }
    if (!closing) path.push(to);
  }

  path.forEach((p, i) => {
    p.index = i;
    // Alternate the stacking along each edge; corners sit on top of both their neighbours.
    if (!p.corner) p.z = 1 + (i % 2);
    if (!p.corner) clamp(p, p.edge, REACH * depthOf(p.edge) - 2, page);
  });

  // A scrap may only touch its neighbours along the path. Straighten any that reach further, else try another seed.
  const n = path.length;
  const neighbours = (i: number, j: number) => j - i === 1 || (sides && i === 0 && j === n - 1);
  for (let pass = 0; pass < 4; pass++) {
    let clashes = 0;
    for (let i = 0; i < n; i++)
      for (let j = i + 2; j < n; j++) {
        if (neighbours(i, j) || !touches(path[i]!, path[j]!, 1, 2, 2)) continue;
        clashes++;
        path[i]!.turn /= 2;
        path[j]!.turn /= 2;
      }
    if (clashes === 0) break;
    if (pass === 3) return null;
  }
  // Neighbours must still overlap once turned: straighten a pair that has come apart, else try another seed.
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if ((j === 0 && !sides) || (!sides && path[i]!.corner && path[j]!.corner)) continue;
    for (let tries = 0; !touches(path[i]!, path[j]!, 3, 3); tries++) {
      if (tries === 3) return null;
      path[i]!.turn /= 2;
      path[j]!.turn /= 2;
    }
  }
  return path;
}

/**
 * The largest bare patch inside the bands, estimated on a coarse grid from the scraps' traced outlines: the
 * diameter of the biggest circle that fits in the band without touching a scrap. The band here is as deep as the
 * smallest scrap reaches, so the ragged inner edge does not count.
 */
function biggestGap(path: Placed[], options: FrameOptions): number {
  const { width, height, bandDepth, sideDepth } = options;
  const cell = 4;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const bare = new Uint8Array(cols * rows);
  const band = SIZE[0] * bandDepth;
  const side = SIZE[0] * sideDepth;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const px = (x + 0.5) * cell;
      const py = (y + 0.5) * cell;
      if (py < band || py > height - band || px < side || px > width - side) bare[y * cols + x] = 1;
    }
  for (const p of path) {
    const f = frame(p);
    const e = extent(p);
    const x0 = Math.max(0, Math.floor((f.cx - e.x) / cell));
    const x1 = Math.min(cols - 1, Math.floor((f.cx + e.x) / cell));
    const y0 = Math.max(0, Math.floor((f.cy - e.y) / cell));
    const y1 = Math.min(rows - 1, Math.floor((f.cy + e.y) / cell));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (bare[y * cols + x] && covers(p, f, (x + 0.5) * cell, (y + 0.5) * cell)) bare[y * cols + x] = 0;
  }
  // Distance from each bare cell to the nearest covered or out-of-band cell, in two chamfer passes.
  const d = new Float32Array(cols * rows);
  for (let i = 0; i < d.length; i++) d[i] = bare[i] ? 1e6 : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : d[y * cols + x]!);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (d[i]) d[i] = Math.min(d[i]!, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + Math.SQRT2, at(x + 1, y - 1) + Math.SQRT2);
    }
  let best = 0;
  for (let y = rows - 1; y >= 0; y--)
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      if (d[i]) d[i] = Math.min(d[i]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + Math.SQRT2, at(x - 1, y + 1) + Math.SQRT2);
      best = Math.max(best, d[i]!);
    }
  return best * 2 * cell;
}

/** How many good layouts to compare before keeping the fullest. */
const CANDIDATES = 8;

/** The frame for a page of this size. The same size always gives the same frame. */
export function layoutFrame(options: FrameOptions): Placed[] {
  const base = Math.round(options.width) * 7919 + (options.sideDepth > 0 ? 1 : 0);
  let best: { path: Placed[]; gap: number } | null = null;
  let found = 0;
  for (let k = 0; k < 120 && found < CANDIDATES; k++) {
    const path = attempt(options, base + k);
    if (!path) continue;
    found++;
    const gap = biggestGap(path, options);
    if (!best || gap < best.gap) best = { path, gap };
  }
  return best?.path ?? [];
}
