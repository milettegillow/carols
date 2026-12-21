import { createHash } from 'node:crypto';
import type { APIContext } from 'astro';
import { carols, type Carol } from '../data/carols';

/** Voting closes and the winner is revealed at the start of Christmas Eve, Pacific time. */
export const CLOSES_AT = new Date('2026-12-24T00:00:00-08:00');

export function isClosed(now: Date = new Date()): boolean {
  return now.getTime() >= CLOSES_AT.getTime();
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

const carolsById = new Map(carols.map((carol) => [carol.id, carol]));

export function getCarol(id: unknown): Carol | undefined {
  return typeof id === 'string' ? carolsById.get(id) : undefined;
}

/** Every unordered pair of carols, keyed by pairKey. */
export const allPairs: Array<{ key: string; a: Carol; b: Carol }> = carols.flatMap((a, i) =>
  carols.slice(i + 1).map((b) => ({ key: pairKey(a.id, b.id), a, b })),
);

const IP_SALT = 'carols-2026-holly-ivy-wassail';

function clientIp(context: APIContext): string {
  try {
    if (context.clientAddress) return context.clientAddress;
  } catch {
    // clientAddress throws when the adapter cannot supply it
  }
  const forwarded = context.request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return context.request.headers.get('x-real-ip') ?? 'unknown';
}

export function ipHash(context: APIContext): string {
  return createHash('sha256')
    .update(clientIp(context) + IP_SALT)
    .digest('hex')
    .slice(0, 16);
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
