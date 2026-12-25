import type { LatLng, MapZoneProperties } from '../../types/map';
import { polygonLabelLayout } from '../../utils/map/polygonLabelLayout';
import centers from './siteLabelCenters.json';

type Zone = GeoJSON.Feature<GeoJSON.Polygon, MapZoneProperties>;

// For a parallelogram every rotated bounding rectangle shares this centre.
// Allow tiny coordinate rounding from the conversion to longitude/latitude.
export function parallelogramCenter(zone: Zone): LatLng | undefined {
  const rings = zone.geometry.coordinates;
  if (rings.length !== 1 || rings[0].length !== 5) return;
  const [a,b,c,d,end] = rings[0];
  if (a[0] !== end[0] || a[1] !== end[1]) return;
  if (Math.abs(a[0]+c[0]-b[0]-d[0]) > 1e-10 || Math.abs(a[1]+c[1]-b[1]-d[1]) > 1e-10) return;
  return { lng: (a[0]+b[0]+c[0]+d[0])/4, lat: (a[1]+b[1]+c[1]+d[1])/4 };
}

// The original polygon layout depends on the outer ring, holes and whether
// the feature is a numbered pitch. Invalidate the baked result on edits.
export function footprintKey(zone: Zone): number {
  const coords = JSON.stringify(zone.geometry.coordinates);
  let key = zone.properties.parentZoneId ? 1 : 0;
  for (let i = 0; i < coords.length; i++) key = Math.imul(key ^ coords.charCodeAt(i), 16777619);
  return key >>> 0;
}

// Regenerate with node scripts/test-site-centers.mjs --write after a plan update.
const saved: Record<string, number[]> = centers;
const edited = new WeakMap<Zone, { key: number; center: LatLng }>();
export function siteLabelCenter(zone: Zone): LatLng {
  const center = parallelogramCenter(zone);
  if (center) return center;
  const key = footprintKey(zone);
  const entry = saved[zone.properties.id];
  if (entry && entry[0] === key) return { lng: entry[1], lat: entry[2] };
  // A CMS update can change coordinates without changing the feature ID.
  const previous = edited.get(zone);
  if (previous?.key === key) return previous.center;
  const exact = polygonLabelLayout(zone).center;
  edited.set(zone, { key, center: exact });
  return exact;
}
