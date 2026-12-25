import { nearestPointOnLine } from '@turf/nearest-point-on-line';
import type { MapPathsGeoJson, MapZonesGeoJson } from '../../types/map';

type Path = MapPathsGeoJson['features'][number];
type XY = [number, number];

// The registered plan has a single approach for each long diagonal block,
// and no approach for the short one. Add the missing outside faces only.
// Row order and corner winding follow the ticket grid in festival-map-plan.
const faces = [
  ['241–246', 243, 241, 0],
  ['241–246', 244, 246, 3],
  ['247–266', 257, 266, 3],
  ['267–296', 282, 296, 3],
] as const;

export function pitchAisles(open: Path[], zones?: MapZonesGeoJson): Path[] {
  const spine = open.find(p => p.properties.id === 'plan-2026-autocamp-spine');
  if (!spine || !zones) return [];
  const pitches = new Map(zones.features.filter(f => f.properties.parentZoneId === 'plan-2026-autocamp')
    .map(f => [f.properties.bookingNumber, f]));
  const aisles: Path[] = [];
  for (const [group, first, last, corner] of faces) {
    const parent = group === '241–246' ? spine : open.find(p =>
      p.properties.id === 'plan-2026-autocamp-angled-' + group.replace('–', '-'));
    if (!parent) continue; // A closed or removed row must not be reopened.
    const outer = (n: number, i: number): XY | null => {
      const pitch = pitches.get(n);
      const ring = pitch?.geometry.coordinates[0];
      if (!pitch || pitch.properties.bookingGroup !== group || ring?.length !== 5) return null;
      const [x, y] = ring[i], opposite = ring[3 - i];
      // 35% of the bay depth puts the centreline about 1.65 m outside.
      return [x + (x - opposite[0]) * .35, y + (y - opposite[1]) * .35];
    };
    const left = outer(first, corner), right = outer(last, corner === 0 ? 1 : 2);
    if (!left || !right) continue;
    const joint = nearestPointOnLine(spine, left, { units: 'meters' });
    if (joint.properties.pointDistance > 12) continue;
    aisles.push({
      type: 'Feature',
      properties: { id: 'pitch-face-' + first, pathKind: 'walkway', routingOnly: true },
      geometry: { type: 'LineString', coordinates: [joint.geometry.coordinates, left, right] },
    });
  }
  return aisles;
}
