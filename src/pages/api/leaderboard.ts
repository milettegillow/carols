import type { APIRoute } from 'astro';
import { getRankings } from '../../lib/rankings';
import { json } from '../../lib/voting';

export const prerender = false;

export const GET: APIRoute = async () => json(await getRankings());
