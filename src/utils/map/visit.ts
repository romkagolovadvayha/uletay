import type { LatLng, MapPoiCategory, MapPoisGeoJson, MapZonesGeoJson } from '../../types/map';
import { haversineMeters } from './geo-math';
import { poiCoordinate } from './poiData';

export function hasPreliminaryPlan(year: number, zones?: MapZonesGeoJson, pois?: MapPoisGeoJson) {
  return year > 2026 && Boolean(
    zones?.features.some(item => item.properties.id.startsWith('plan-2026-')) ||
    pois?.features.some(item => item.properties.id.startsWith('plan-2026-')),
  );
}

export function helpPoints(pois: MapPoisGeoJson | undefined, category: 'medical' | 'security', origin?: LatLng | null) {
  const points = (pois?.features ?? [])
    .filter(poi => poi.properties.category === category && poi.properties.status !== 'closed')
    .map(poi => ({ poi, distance: origin ? haversineMeters(origin, poiCoordinate(poi)) : null }));
  if (origin) points.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  return points;
}

const searchTerms: Partial<Record<MapPoiCategory, string>> = {
  medical: 'медпункт врач скорая первая помощь',
  security: 'охрана безопасность',
  toilet: 'туалет wc санузел',
  foodcourt: 'еда поесть фудкорт',
  water: 'вода',
  entrance: 'вход кпп',
  stage: 'сцена',
};

export function matchesMapSearch(place: { name: string; description?: string }, category: MapPoiCategory | null, query: string) {
  const terms = category ? searchTerms[category] : '';
  return [place.name, place.description, terms].filter(Boolean).join(' ').toLocaleLowerCase('ru')
    .replace(/ё/g, 'е').includes(query);
}

// The help screen and map have separate location subscriptions. Never put
// the visitor's GPS fix in a route URL, saved navigation state or analytics.
let pendingStart: { id: string; point: LatLng; created: number } | null = null;

export function rememberHelpStart(point: LatLng) {
  const created = Date.now();
  const id = 'device-' + created;
  pendingStart = { id, point, created };
  return id;
}

export function takeHelpStart(id: string) {
  if (id !== pendingStart?.id) return null;
  const { point, created } = pendingStart;
  pendingStart = null;
  return Date.now() - created <= 60_000 ? point : null;
}
