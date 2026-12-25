import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { MapZonesGeoJson } from '../src/types/map';
import { AUTOCAMP_GROUPS, autocampCoordinates, autocampGroup, pitchGroupId, zoneTitle } from '../src/utils/map/autocamp';

const { mapZones }: { mapZones: MapZonesGeoJson } = JSON.parse(
  readFileSync(new URL('../src/data/festivalMapSnapshot.json', import.meta.url), 'utf8'),
);
const spots = mapZones.features.filter(({ properties: p }) =>
  p.parentZoneId === 'plan-2026-autocamp' || p.parentZoneId === 'plan-2026-motorhomes');
assert.equal(spots.length, 308);

const ranges = ['A1', ...Array.from({ length: 12 }, (_, i) => String(i * 20 + 1)), '241', '247', '267'];
assert.deepEqual(AUTOCAMP_GROUPS.map(g => g.id), ['all', ...ranges]);
const covered = new Set<string>();
for (const group of AUTOCAMP_GROUPS) {
  const expected = spots.filter(({ properties: p }) => group.id === 'all' ||
    (p.parentZoneId === 'plan-2026-motorhomes' ? group.id === 'A1' : p.bookingGroup === group.label));
  assert.ok(expected.length, group.label);
  assert.deepEqual(autocampCoordinates(mapZones, group), expected.flatMap(zone => zone.geometry.coordinates[0]),
    'The camera should frame the exact outer rings of ' + group.label);
  if (group.id === 'all') continue;
  for (const { properties } of expected) {
    assert.equal(pitchGroupId(properties), group.id);
    assert.ok(!covered.has(properties.id), properties.name);
    covered.add(properties.id);
    if (group.id === 'A1') assert.match(zoneTitle(properties), /^Автодом A\d+$/);
    else assert.equal(zoneTitle(properties), 'Автокемпинг №' + properties.bookingNumber);
  }
}
assert.equal(covered.size, 308);
assert.equal(autocampGroup('invalid'), undefined);
assert.deepEqual(autocampCoordinates(undefined, AUTOCAMP_GROUPS[0]), []);
const pitch = spots.find(s => s.properties.bookingNumber === 296)!.properties;
assert.equal(pitchGroupId({ ...pitch, bookingGroup: undefined }), 'all');
assert.equal(pitchGroupId({ ...pitch, parentZoneId: 'other' }), undefined);
console.log('Autocamp groups: all 296 pitches and 12 motorhomes map to the right row, title and camera bounds.');
