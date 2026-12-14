import type { Carol } from '../data/carols';

export function displayTitle(carol: Pick<Carol, 'title' | 'setting'>): string {
  return carol.setting ? `${carol.title} (${carol.setting})` : carol.title;
}
