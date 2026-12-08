import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getArtistMusicStatItems, isArtistMusicStats, withProtectedMusicStats } from '../shared/artist-music-stats';
import { mergeYandexMusicStats, type YandexMusicSnapshot } from '../shared/yandex-music-refresh';
import { validateAppData } from '../shared/app-data-validation';
import { syncAppHeadliners as normalizeClient } from '../src/utils/headlinersCore';
import { syncAppHeadliners as normalizeCms } from '../cms/src/lib/headliners';
import { resolveAllHeadlinerLastFm } from '../cms/src/lib/headliner-lastfm-resolve';
import { mergeLastFmProfiles } from '../src/utils/lastfmMerge';
import { resolveArtistProfile } from '../shared/artist-identity';
import type { AppData } from '../src/types';

const data = JSON.parse(readFileSync('public/api/data', 'utf8')) as AppData;
const snapshot = JSON.parse(readFileSync('cms/data/yandex-artist-stats.json', 'utf8')) as YandexMusicSnapshot;
const merged = mergeYandexMusicStats(data, snapshot);
assert.ok(validateAppData(merged));
const mappings = JSON.parse(readFileSync('cms/data/yandex-artist-ids.json', 'utf8')) as { headlinerId: string }[];
assert.equal(Object.keys(snapshot.artists).length, mappings.length);
for (const [id, stats] of Object.entries(snapshot.artists)) {
  assert.ok(isArtistMusicStats(stats));
  assert.ok(merged.headliners.find(a => a.id === id)?.musicStats);
}
const artist = merged.headliners.find(a => a.id === 'hl-стигмата-stigmata')!;
assert.deepEqual(resolveArtistProfile(merged.headliners, 'hl-stigmata')?.musicStats, artist.musicStats);
assert.deepEqual(mergeYandexMusicStats(merged, snapshot), merged, 'Repeated imports must be idempotent');
const oldSnapshot = structuredClone(snapshot);
for (const stats of Object.values(oldSnapshot.artists)) { stats.updatedAt = '2020-01-01T00:00:00Z'; stats.monthlyListeners = 1; }
assert.deepEqual(mergeYandexMusicStats(merged, oldSnapshot), merged, 'An older snapshot cannot replace newer statistics');
assert.throws(() => mergeYandexMusicStats(merged, { ...snapshot, festivalYear: 2028 }));
assert.equal(isArtistMusicStats({ ...artist.musicStats, likes: -1 }), false);
assert.equal(isArtistMusicStats({ ...artist.musicStats, monthlyListeners: '100' }), false);
assert.equal(isArtistMusicStats({ ...artist.musicStats, artistId: 'artist/123' }), false);

// Simulate a later successful Last.fm refresh with unrelated, newer counters.
const later = { ...merged, headliners: merged.headliners.map(a => a.lastfm ? { ...a, lastfm: { ...a.lastfm, listeners: 99999999, playcount: 88888888, updatedAt: '2030-01-01T00:00:00Z' } } : a) };
for (const normalized of [normalizeClient(later), normalizeCms(later)]) {
  const current = normalized.headliners.find(a => a.id === artist.id)!;
  assert.deepEqual(current.musicStats, artist.musicStats, 'Normalizers must retain independent Yandex statistics');
  assert.equal(getArtistMusicStatItems(current)[0].value, artist.musicStats!.monthlyListeners);
  assert.deepEqual(current.genres, artist.genres);
}
const resolved = resolveAllHeadlinerLastFm(later.headliners).map(withProtectedMusicStats).find(a => a.id === artist.id)!;
assert.equal(resolved.lastfm?.listeners, artist.musicStats!.monthlyListeners);
assert.equal(resolved.lastfm?.playcount, undefined, 'Likes must never be sent as legacy play counts');
const clientProfile = mergeLastFmProfiles([resolved.lastfm!])!;
assert.deepEqual(getArtistMusicStatItems({ ...artist, lastfm: clientProfile }).map(s => s.label), ['слушателей за месяц', 'лайков']);
assert.deepEqual(getArtistMusicStatItems({ musicStats: { ...artist.musicStats!, monthlyListeners: 0, likes: 0 } }).map(s => s.value), [0, 0]);
for (let i = 0; i < data.headliners.length; i++) {
  const { musicStats: _before, ...before } = data.headliners[i];
  const { musicStats: _after, ...after } = merged.headliners[i];
  assert.deepEqual(after, before, 'The sync may only change independent music statistics');
}
console.log(`Yandex statistics: ${mappings.length} verified profiles, aliases, source precedence, Last.fm refresh protection, normalizers, validation and idempotence OK.`);
