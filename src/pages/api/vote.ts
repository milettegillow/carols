import type { APIRoute } from 'astro';
import { DEFAULT_RATING, getRedis, KEYS } from '../../lib/redis';
import { getCarol, ipHash, isClosed, json, pairKey } from '../../lib/voting';

export const prerender = false;

const K = 32;

export const POST: APIRoute = async (context) => {
  if (isClosed()) return json({ closed: true }, 403);

  let body: { winner?: unknown; loser?: unknown };
  try {
    body = await context.request.json();
  } catch {
    return json({ error: 'Invalid body' }, 400);
  }

  const winner = getCarol(body?.winner);
  const loser = getCarol(body?.loser);
  if (!winner || !loser || winner.id === loser.id) {
    return json({ error: 'Unknown or identical carols' }, 400);
  }

  const redis = getRedis();
  const key = pairKey(winner.id, loser.id);

  const added = await redis.sadd(KEYS.voted(ipHash(context)), key);
  if (added === 0) return json({ counted: false });

  // Seed missing ratings at the default, then read both.
  await redis.zadd(
    KEYS.elo,
    { nx: true },
    { score: DEFAULT_RATING, member: winner.id },
    { score: DEFAULT_RATING, member: loser.id },
  );
  const [winnerRating, loserRating] = await Promise.all([
    redis.zscore(KEYS.elo, winner.id),
    redis.zscore(KEYS.elo, loser.id),
  ]);

  const rw = Number(winnerRating ?? DEFAULT_RATING);
  const rl = Number(loserRating ?? DEFAULT_RATING);
  const expectedWin = 1 / (1 + 10 ** ((rl - rw) / 400));
  const delta = K * (1 - expectedWin);

  // Increments rather than overwrites, so concurrent votes on the same carol both land.
  await redis
    .pipeline()
    .zincrby(KEYS.elo, delta, winner.id)
    .zincrby(KEYS.elo, -delta, loser.id)
    .hincrby(KEYS.pairs, key, 1)
    .exec();

  return json({ counted: true });
};
