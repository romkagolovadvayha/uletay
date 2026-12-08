/** Independent Yandex snapshot. Last.fm refreshes must never replace this field. */
export type ArtistMusicStats = {
  source: 'yandex-music';
  artistId: string;
  monthlyListeners: number;
  likes: number;
  updatedAt: string;
};

export function isArtistMusicStats(value: unknown): value is ArtistMusicStats {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return v.source === 'yandex-music' && typeof v.artistId === 'string' && /^\d+$/.test(v.artistId) &&
    Number.isSafeInteger(v.monthlyListeners) && Number(v.monthlyListeners) >= 0 &&
    Number.isSafeInteger(v.likes) && Number(v.likes) >= 0 &&
    typeof v.updatedAt === 'string' && Number.isFinite(Date.parse(v.updatedAt));
}

/** Product's explicit legacy mapping. These are likes/monthly audience, not streams. */
export function getYandexLegacyCounters(stats: ArtistMusicStats): { listeners: number; playcount: number } {
  return { listeners: stats.likes, playcount: stats.monthlyListeners };
}
