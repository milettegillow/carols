import { Redis } from '@upstash/redis';

let client: Redis | undefined;

export function getRedis(): Redis {
  if (!client) {
    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_TOKEN;
    if (!url || !token) {
      throw new Error('KV_REST_API_URL and KV_REST_API_TOKEN must be set');
    }
    client = new Redis({ url, token });
  }
  return client;
}

export const KEYS = {
  elo: 'carols:elo',
  pairs: 'carols:pairs',
  voted: (ipHash: string) => `carols:voted:${ipHash}`,
} as const;

export const DEFAULT_RATING = 1000;
