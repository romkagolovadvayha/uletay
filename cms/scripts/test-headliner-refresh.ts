import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { AppData } from '../src/types';
import { resolveAllHeadlinerLastFm } from '../src/lib/headliner-lastfm-resolve';
import { toClientHeadliner } from '../src/lib/client-headliner';
import { syncAppHeadliners } from '../src/lib/headliners';
import { fetchArtistImage } from '../src/lib/fetch-artist-image';
import './test-manual-genres';

const catalog = JSON.parse(readFileSync(new URL('../seed/content.json', import.meta.url), 'utf8')) as AppData;
const before = JSON.stringify(catalog);
const stored = syncAppHeadliners(catalog).headliners;
const render = () => resolveAllHeadlinerLastFm(stored).map(toClientHeadliner);
const first = render();
assert.deepEqual(render(), first, 'No refresh or timestamp changes when reading the catalog');
const archived = stored.filter(artist => artist.lastfm?.topTracks?.length);
assert(archived.length > 0);
for (const artist of archived) {
  const item = first.find(entry => entry.id === artist.id)!;
  assert.ok(item.lastfm?.topTracks?.length);
  assert.equal(item.imageUrl, artist.imageUrl);
  if (!artist.linkedHeadlinerIds?.length) assert.equal(item.lastfm.updatedAt, artist.lastfm?.updatedAt);
}
assert.equal(JSON.stringify(catalog), before, 'Reading stored music metadata leaves the original data unchanged');
console.log('Offline music archive: preserved tracks, source timestamps and local image URLs for', archived.length, 'artists');

async function checkImageSources() {
  const previousFetch = globalThis.fetch;
  const requests: string[] = [];
  try {
    globalThis.fetch = async input => {
      requests.push(String(input));
      return Response.redirect('https://lastfm.freetls.fastly.net/i/u/mock.webp');
    };
    await assert.rejects(fetchArtistImage('https://www.last.fm/mock', 'QA'), /unavailable/);
    await assert.rejects(fetchArtistImage('https://images.invalid/mock', 'QA'), /unavailable/);
    assert.deepEqual(requests, ['https://images.invalid/mock']);
  } finally {
    globalThis.fetch = previousFetch;
  }
}
checkImageSources().catch(error => { console.error(error); process.exitCode = 1; });
