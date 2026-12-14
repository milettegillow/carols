import type { APIRoute } from 'astro';
import { getRedis, KEYS } from '../../lib/redis';
import { allPairs, ipHash, isClosed, json, shuffle } from '../../lib/voting';

export const prerender = false;

const SAMPLE_SIZE = 30;

export const GET: APIRoute = async (context) => {
  const redis = getRedis();
  const last = context.url.searchParams.get('last');

  const voted = new Set(await redis.smembers(KEYS.voted(ipHash(context))));
  const candidates = allPairs.filter((pair) => pair.key !== last);
  const unvoted = candidates.filter((pair) => !voted.has(pair.key));

  let chosen;
  if (unvoted.length === 0) {
    chosen = candidates[Math.floor(Math.random() * candidates.length)]!;
  } else {
    const sample = shuffle(unvoted).slice(0, SAMPLE_SIZE);
    const counts =
      (await redis.hmget<Record<string, number | null>>(KEYS.pairs, ...sample.map((p) => p.key))) ?? {};
    const countOf = (key: string) => Number(counts[key] ?? 0);
    const lowest = Math.min(...sample.map((p) => countOf(p.key)));
    chosen = sample.find((p) => countOf(p.key) === lowest)!;
  }

  const [left, right] = Math.random() < 0.5 ? [chosen.a, chosen.b] : [chosen.b, chosen.a];
  return json({ left, right, closed: isClosed() });
};
