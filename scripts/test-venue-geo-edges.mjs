import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { require as tsx } from 'tsx/cjs/api';

const { findInternalPathAsync } = tsx('../src/utils/map/pathfinding.ts', import.meta.url);
const { zoneTargetPoint, polygonCentroid } = tsx('../src/utils/map/zoneGeo.ts', import.meta.url);
const { haversineMeters } = tsx('../src/utils/map/geo-math.ts', import.meta.url);
const { buildSiteData, siteLine, sitePoint } = tsx('../src/components/map/siteData.ts', import.meta.url);
const { visitorPathFeatures, routeCrossesFenceZones, routeCrossesFencePaths, extractFenceZones, extractFencePaths }
  = tsx('../src/utils/map/fenceRouting.ts', import.meta.url);
const { mapZones: zones, mapPaths: paths, mapPois: pois } =
  JSON.parse(readFileSync('src/data/festivalMapSnapshot.json', 'utf8'));
const { places } = buildSiteData({ zones, paths, pois, filter: 'autocamp' });
const pitches = zones.features.filter(f => f.properties.parentZoneId);
const byId = new Map(pitches.map(p => [p.properties.id, p]));
const view = places.filter(p => byId.has(p.id)).map(p => ({
  type: 'Feature', properties: { id: p.id }, geometry: { type: 'Polygon', coordinates: p.parts[0] },
}));
assert.equal(pitches.length, 308);
assert.equal(view.length, pitches.length);
const [lng, lat] = pois.features.find(f => f.properties.id === 'plan-2026-main-gate').geometry.coordinates;
const gate = { lng, lat };
const fences = extractFenceZones(zones);
const barriers = extractFencePaths(paths);
const walk = (a, b) => findInternalPathAsync(paths, a, b, zones);
const asPoint = ([lng, lat]) => ({ lng, lat });
const target = n => zoneTargetPoint(pitches.find(f => f.properties.bookingNumber === n), zones);

// Verify the path rendered over the actual ticket polygons, not only that
// the router returned some path. The original final connectors cut through
// 27 other plots even though none of these routes intersected a fence.
for (const p of places.filter(p => byId.has(p.id))) {
  const zone = byId.get(p.id);
  const others = pitches.filter(z => z !== zone);
  const adjacent = view.filter(q => q.properties.id !== p.id);
  assert.equal(routeCrossesFenceZones([[p.x, p.z]], adjacent), false, 'Ambiguous label ' + p.number);
  assert.ok(routeCrossesFenceZones([[p.x, p.z]], view), 'Label outside ' + p.number);
  const dest = zoneTargetPoint(zone, zones);
  const center = polygonCentroid(zone.geometry.coordinates[0]);
  const [x, y] = zone.geometry.coordinates[0][1];
  const saved = { lng: center.lng * .1 + x * .9, lat: center.lat * .1 + y * .9 };
  for (const [a, b] of [[gate, dest], [saved, gate]]) {
    const route = await walk(a, b);
    assert.ok(route, 'No path for ' + p.number);
    const c = route.coordinates;
    assert.ok(haversineMeters(asPoint(c[0]), a) < .51 && haversineMeters(asPoint(c.at(-1)), b) < .51);
    assert.equal(routeCrossesFencePaths(c, barriers) || routeCrossesFenceZones(c, fences), false, 'Restricted ' + p.number);
    assert.equal(routeCrossesFenceZones(c, others), false, 'Neighbour crossed on ground ' + p.number);
    assert.equal(routeCrossesFenceZones(siteLine(c), adjacent), false, 'Neighbour crossed on plan ' + p.number);
  }
}

// The four extra walking approaches correspond to the same thin lanes
// in the baked plan. Closing the source aisle in the editor suppresses them.
const extras = visitorPathFeatures(paths, zones).filter(p => p.properties.sourcePathId.startsWith('pitch-face-'));
assert.equal(extras.length, 4);
const model = readFileSync('venue/model.js', 'utf8');
for (const f of extras) {
  const coords = f.geometry.coordinates.flatMap(sitePoint).join(',');
  assert.ok(model.includes('road([' + coords + '],1.8,2)'), f.properties.id + ' out of sync with model');
}
const closed = structuredClone(paths);
closed.features.find(p => p.properties.id === 'plan-2026-autocamp-angled-267-296').properties.closed = true;
assert.ok(!visitorPathFeatures(closed, zones).some(p => p.properties.sourcePathId === 'pitch-face-282'));
assert.equal(await findInternalPathAsync(closed, gate, target(296), zones), null);
assert.equal(await findInternalPathAsync(closed, target(296), gate, zones), null);
assert.ok(await findInternalPathAsync(closed, gate, target(266), zones));
const pin = target(296);
assert.equal((await walk(pin, pin)).distanceMeters, 0);
const barrier = structuredClone(zones);
barrier.features.find(p => p.properties.bookingNumber === 296).properties.accessRestricted = true;
assert.equal(await findInternalPathAsync(paths, gate, pin, barrier), null);
assert.equal(await findInternalPathAsync(paths, pin, gate, barrier), null);
console.log('Pitch routing passed: 308 arrivals, 308 returns from saved pins, matching model, closures and access restrictions.');
