import type { MapZoneProperties, MapZonesGeoJson } from '../../types/map';

const AUTOCAMP = 'plan-2026-autocamp';
const MOTORHOMES = 'plan-2026-motorhomes';

function numberRange(start: number, end: number) {
  return { id: String(start), label: `${start}–${end}`, start, end };
}

// Ranges follow the ticket layout. The last three rows are not uniform.
export const AUTOCAMP_GROUPS = [
  { id: 'all', label: 'Все места', start: 1, end: 296 },
  { id: 'A1', label: 'A1–A12', start: 1, end: 12 },
  ...Array.from({ length: 12 }, (_, index) => numberRange(index * 20 + 1, index * 20 + 20)),
  numberRange(241, 246),
  numberRange(247, 266),
  numberRange(267, 296),
].map(group => ({
  ...group,
  accessibilityLabel: group.id === 'all' ? 'Показать все места автокемпинга' : `Показать места ${group.label}`,
}));

type Group = (typeof AUTOCAMP_GROUPS)[number];

export function autocampGroup(id: string) {
  return AUTOCAMP_GROUPS.find(group => group.id === id);
}

export function pitchGroupId(zone: MapZoneProperties) {
  if (zone.parentZoneId === MOTORHOMES) return 'A1';
  if (zone.parentZoneId !== AUTOCAMP) return undefined;
  return AUTOCAMP_GROUPS.find(group => group.label === zone.bookingGroup)?.id ?? 'all';
}

export function zoneTitle(zone: MapZoneProperties) {
  if (zone.bookingNumber) return 'Автокемпинг №' + zone.bookingNumber;
  if (zone.parentZoneId === MOTORHOMES) return 'Автодом ' + zone.name.split(' ').pop();
  return zone.name;
}

function inGroup(zone: MapZoneProperties, group: Group) {
  if (zone.parentZoneId === MOTORHOMES) return group.id === 'A1' || group.id === 'all';
  if (zone.parentZoneId !== AUTOCAMP || group.id === 'A1') return false;
  const number = zone.bookingNumber;
  return group.id === 'all' || (number != null && number >= group.start && number <= group.end);
}

export function autocampCoordinates(zones: MapZonesGeoJson | undefined, group: Group): [number, number][] {
  return (zones?.features ?? [])
    .filter(zone => inGroup(zone.properties, group))
    .flatMap(zone => zone.geometry.coordinates[0].map(([lng, lat]): [number, number] => [lng, lat]));
}
