import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { require as tsx } from 'tsx/cjs/api';

const { parallelogramCenter, footprintKey, siteLabelCenter } =
  tsx('../src/components/map/siteLabelCenter.ts', import.meta.url);
const { buildMapPlaceMarkers } = tsx('../src/utils/map/placeMarkers.ts', import.meta.url);
const { polygonLabelLayout } = tsx('../src/utils/map/polygonLabelLayout.ts', import.meta.url);
const { buildSiteData, sitePoint } = tsx('../src/components/map/siteData.ts', import.meta.url);
const { mapZones: zones, mapPaths: paths, mapPois: pois } =
  JSON.parse(readFileSync('src/data/festivalMapSnapshot.json', 'utf8'));
const visible = zones.features.filter(f => f.properties.zoneType !== 'fence');
const irregular = visible.filter(zone => !parallelogramCenter(zone));
if (process.argv.includes('--write')) {
  const entries = irregular.map(zone => {
    const { lng, lat } = polygonLabelLayout(zone).center;
    return '  ' + JSON.stringify(zone.properties.id) + ': ' + JSON.stringify([footprintKey(zone), lng, lat]);
  });
  writeFileSync('src/components/map/siteLabelCenters.json', '{\n' + entries.join(',\n') + '\n}\n');
  console.log('Saved', irregular.length, 'irregular label centres.');
} else {
  const saved = JSON.parse(readFileSync('src/components/map/siteLabelCenters.json', 'utf8'));
  for (const zone of irregular) {
    assert.equal(saved[zone.properties.id]?.[0], footprintKey(zone),
      'Run node scripts/test-site-centers.mjs --write for ' + zone.properties.id);
  }
  const legacy = buildMapPlaceMarkers(visible, []);
  for (const [i,zone] of visible.entries()) {
    const center = siteLabelCenter(zone);
    assert.ok(legacy[i].layout, 'Original 2D labels still have dimensions');
    const [lng,lat] = legacy[i].coordinates;
    assert.ok(Math.hypot((lng-center.lng)*111320,(lat-center.lat)*111320)<.02,zone.properties.id);
    assert.deepEqual(sitePoint([center.lng,center.lat]),sitePoint([lng,lat]),zone.properties.id);
  }
  const moved = structuredClone(irregular[0]);
  for (const delta of [.00002, .00001]) {
    for (const p of moved.geometry.coordinates[0]) p[0] += delta;
    const result = buildSiteData({ zones:{...zones,features:[moved]}, paths, pois, filter:'all' });
    const pin = result.places.find(p => p.id === moved.properties.id);
    const center = polygonLabelLayout(moved).center;
    assert.deepEqual([pin.x,pin.z],sitePoint([center.lng,center.lat]),'CMS edits invalidate the cached centre');
  }
  console.log('Venue centres:',visible.length,'unchanged, including',irregular.length,'irregular shapes, CMS edit passed.');
}
