export type FavoriteType = 'performance' | 'autograph' | 'food' | 'artist';

export function favoriteKey(type: FavoriteType, id: string): string {
  const prefix = type === 'performance' ? 'perf' : type === 'autograph' ? 'auto' : type === 'artist' ? 'artist' : 'food';
  return `${prefix}:${id}`;
}

export function normalizeFavoriteKeys(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const keys = items.filter((item): item is string => typeof item === 'string' && item.length > 0);
  return [...new Set(keys.map(item => item.includes(':') ? item : favoriteKey('performance', item)))];
}
