import { getArtistWishId } from './artist-identity';
import { isArtistMusicStats, type ArtistMusicStats } from './artist-music-stats';

export type YandexMusicSnapshot = { festivalYear: number; artists: Record<string, ArtistMusicStats> };

/** Merge only independent statistics, leaving genres, tracks and biographies intact. */
export function mergeYandexMusicStats<T extends { festival: { year: number }; headliners: { id: string; years: number[]; musicStats?: ArtistMusicStats }[] }>(data: T, snapshot: YandexMusicSnapshot): T {
  if (data.festival.year !== snapshot.festivalYear) throw Error('Yandex snapshot belongs to a different festival');
  const announced = new Set(data.headliners.filter(a => a.years.includes(data.festival.year)).map(a => getArtistWishId(a.id)));
  const statsByIdentity = new Map<string, ArtistMusicStats>();
  for (const [id, stats] of Object.entries(snapshot.artists)) {
    if (!isArtistMusicStats(stats)) throw Error('Invalid Yandex music statistics');
    const identity = getArtistWishId(id);
    if (announced.has(identity)) statsByIdentity.set(identity, stats);
  }
  return { ...data, headliners: data.headliners.map(artist => {
    const stats = statsByIdentity.get(getArtistWishId(artist.id));
    if (!stats || (artist.musicStats && Date.parse(artist.musicStats.updatedAt) > Date.parse(stats.updatedAt))) return artist;
    return { ...artist, musicStats: stats };
  }) };
}
