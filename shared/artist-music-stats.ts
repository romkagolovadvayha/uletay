/** Independent Yandex snapshot. Last.fm refreshes must never replace this field. */
export type ArtistMusicStats = {
  source: 'yandex-music';
  artistId: string;
  monthlyListeners: number;
  likes: number;
  updatedAt: string;
};

type ArtistWithStats = {
  musicStats?: ArtistMusicStats;
  lastfm?: { listeners?: number; playcount?: number };
};

export function isArtistMusicStats(value: unknown): value is ArtistMusicStats {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return v.source === 'yandex-music' && typeof v.artistId === 'string' && /^\d+$/.test(v.artistId) &&
    Number.isSafeInteger(v.monthlyListeners) && Number(v.monthlyListeners) >= 0 &&
    Number.isSafeInteger(v.likes) && Number(v.likes) >= 0 &&
    typeof v.updatedAt === 'string' && Number.isFinite(Date.parse(v.updatedAt));
}

export function getArtistMusicStatItems(artist: ArtistWithStats): { key: string; value: number; label: string }[] {
  if (artist.musicStats) return [
    { key: 'monthlyListeners', value: artist.musicStats.monthlyListeners, label: 'слушателей за месяц' },
    { key: 'likes', value: artist.musicStats.likes, label: 'лайков' },
  ];
  return [
    { key: 'listeners', value: artist.lastfm?.listeners, label: 'слушателей' },
    { key: 'playcount', value: artist.lastfm?.playcount, label: 'прослушиваний' },
  ].filter((item): item is { key: string; value: number; label: string } => typeof item.value === 'number');
}

/** Existing clients can read fresh listeners; never mislabel likes as plays. */
export function withProtectedMusicStats<T extends ArtistWithStats>(artist: T): T {
  if (!artist.musicStats || !artist.lastfm) return artist;
  return { ...artist, lastfm: { ...artist.lastfm, listeners: artist.musicStats.monthlyListeners, playcount: undefined } };
}
