import assert from 'node:assert/strict';
import { siteAnchors, siteTriangles } from '../src/components/map/siteAnchors';
import { fromSite, toSite } from '../src/components/map/siteProjection';
import snapshot from '../src/data/festivalMapSnapshot.json';
import type { MapZonesGeoJson } from '../src/types/map';
import { polygonLabelLayout } from '../src/utils/map/polygonLabelLayout';

const zones = (snapshot.mapZones as MapZonesGeoJson).features;
const { mapPaths, mapPois } = snapshot;

function near(actual: number[], expected: number[], tolerance: number, context: string) {
  assert.ok(Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) < tolerance,
    `${context}: ${actual} expected near ${expected}`);
}

function checkGeo([lng, lat]: number[]) {
  const point = toSite(lng, lat);
  near(fromSite(...point), [lng, lat], 1e-10, 'Projected geographic point');
  return point;
}

// Equal winding of every triangle in both grids, a fixed bounding rectangle
// and one matching neighbour at each interior edge prevent overlapping regions.
const edges = new Map<string, number>();
const sums = [0, 0];
for (const [i,j,k] of siteTriangles) {
  const [a,b,c] = [i,j,k].map(n => siteAnchors[n]);
  for (const axis of [0, 2]) {
    const area = (b[axis]-a[axis]) * (c[axis+1]-a[axis+1]) - (c[axis]-a[axis]) * (b[axis+1]-a[axis+1]);
    assert.ok(area > 0, `Folded triangle ${i},${j},${k} in grid ${axis}`);
    sums[axis / 2] += area / 2;
  }
  for (const [p,q] of [[i,j],[j,k],[k,i]]) {
    const key = [Math.min(p,q), Math.max(p,q)].join('/');
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
}
for (const [key, count] of edges) {
  assert.equal(count, ['0/1','1/2','2/3','0/3'].includes(key) ? 1 : 2, key);
}
for (const total of sums) assert.ok(Math.abs(total - 2600 * 2900) < 0.001);
for (const [,,x,z] of siteAnchors) near(toSite(...fromSite(x,z)), [x,z], 1e-6, 'Common vertex');
for (let x=-100; x<1140; x+=11) for (let z=-160; z<1390; z+=13) {
  near(toSite(...fromSite(x,z)), [x,z], 1e-6, 'Picking grid');
}
for (const zone of zones) {
  for (const polygon of [zone.geometry, ...zone.properties.geometryParts ?? []]) {
    for (const ring of polygon.coordinates) ring.forEach(checkGeo);
  }
  const approach = zone.properties.accessPoint;
  if (approach) checkGeo([approach.lng, approach.lat]);
}
for (const path of mapPaths.features) path.geometry.coordinates.forEach(checkGeo);
for (const point of mapPois.features) checkGeo(point.geometry.coordinates);
for (const point of [[37.62,55.75],[0,0],[53.618,56.612]]) checkGeo(point);

function location(zone: typeof zones[number]) {
  const { lng, lat } = polygonLabelLayout(zone).center;
  return checkGeo([lng, lat]);
}
for (const [id, target] of Object.entries({
  'main-gate':[362,674], 'comfort-gate':[827,405],
  'entry-1':[234,679], 'entry-2':[266,753], 'entry-3':[223,553], 'entry-4':[181,559],
})) {
  const gate = mapPois.features.find(f => f.properties.id === 'plan-2026-'+id);
  assert.ok(gate);
  near(checkGeo(gate.geometry.coordinates), target, .05, id);
}
for (const [id, target] of Object.entries({
  'zone-mr8m4008':[758,655], 'zone-mr8m54xa':[382,600], 'zone-mr8m5vsc':[574,859],
  'plan-2026-autograph-west':[370.9,613.1], 'plan-2026-autograph-ren':[771.9,700.2],
  'plan-2026-autograph-south':[613,832], 'plan-2026-hotel':[659,781],
  'plan-2026-medical-ren':[759.1,580.8], 'plan-2026-medical-central':[635.9,714],
  'plan-2026-medical-hotel':[685.4,752.8], 'plan-2026-medical-south':[561.8,794.7],
  'zone-mr8n91tk':[368.5,635.9],
})) {
  const zone = zones.find(f => f.properties.id === id);
  assert.ok(zone);
  near(location(zone), target, .2, id);
}

// The ticket grid is two facing rows in each block. The first row counts
// down from left to right. Check positions by ticket number, not file order.
const pitches = zones.filter(f => f.properties.parentZoneId);
assert.equal(pitches.length, 296+12);
const points = new Map(pitches.map(p => [p.properties.id, location(p)]));
assert.equal(points.size, pitches.length);
function pitch(id: string, x: number, z: number) {
  const point = points.get(id);
  assert.ok(point, 'Missing '+id);
  near(point, [x,z], .25, id);
  for (const [otherId, other] of points) {
    if (id !== otherId) assert.ok(Math.hypot(other[0]-point[0], other[1]-point[1]) > 2.5, id+' overlaps '+otherId);
  }
}
for (let row=0;row<12;row++) {
  pitch('plan-2026-motorhome-a'+(row+1), 372+row*5.7, 1140-row*4.45);
}
function block(first: number, cols: number, x: number, z: number, dx: number, dz: number, sx: number, sz: number) {
  for (let j=0;j<cols;j++) for (let side=0;side<2;side++) {
    const number = side ? first+cols+j : first+cols-1-j;
    pitch('ticket-2027-autocamp-place-'+String(number).padStart(3,'0'),
      x+j*dx+side*sx, z+j*dz+side*sz);
  }
}
for (let i=0;i<12;i++) {
  block(i*20+1,10,324.53+i*1.919+(i>=7?3.41:0),831.06+i*21-(i>=7?.53:0),4.987,-.389,-1.116,5.834);
}
block(241,3,393.48,981.73,2.461,-1.127,1.07,4.29);
block(247,10,396.99,1012.87,2.825,-1.294,1.091,4.37);
block(267,15,403.83,1036.97,2.809,-1.287,1.091,4.37);
console.log(`Site projection passed: ${siteTriangles.length} triangles, ${zones.length} zones, ${mapPaths.features.length} paths, all 296 numbered pitches and A1–A12.`);
