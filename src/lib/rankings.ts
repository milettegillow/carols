import { carols, type Carol } from '../data/carols';
import { DEFAULT_RATING, getRedis, KEYS } from './redis';

export type Ranked = Carol & { rank: number };

/** All carols ordered by Elo, highest first. Missing ratings count as the default. */
export async function getRankings(): Promise<Ranked[]> {
  const flat = await getRedis().zrange<(string | number)[]>(KEYS.elo, 0, -1, { withScores: true });
  const ratings = new Map<string, number>();
  for (let i = 0; i < flat.length; i += 2) {
    ratings.set(String(flat[i]), Number(flat[i + 1]));
  }
  const rating = (id: string) => ratings.get(id) ?? DEFAULT_RATING;

  return [...carols]
    .sort((a, b) => rating(b.id) - rating(a.id) || a.title.localeCompare(b.title))
    .map((carol, i) => ({ ...carol, rank: i + 1 }));
}

