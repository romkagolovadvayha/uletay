import type { FestivalMapConfig, LatLng } from '../../types/map';
import { haversineMeters, isInsideTerritory } from './geo-math';

export type MeetingPoint = { coordinate: LatLng; date: string; time: string };

export function isMeetingPointAllowed(point: LatLng, config: FestivalMapConfig) {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) ||
    Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) return false;
  return config.territoryBounds ? isInsideTerritory(point, config) : haversineMeters(point, config.center) < 3000;
}

export function validMeetingTime(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function meetingPath({ coordinate, date, time }: MeetingPoint) {
  const meet = [coordinate.lat.toFixed(6), coordinate.lng.toFixed(6)].join(',');
  return '/map?meet=' + encodeURIComponent(meet) + '&at=' + encodeURIComponent(date + 'T' + time);
}

export function readMeeting(
  meet: unknown, at: unknown, config: FestivalMapConfig, dates: string[],
): MeetingPoint | null {
  if (typeof meet !== 'string' || typeof at !== 'string' ||
      !/^-?\d{1,2}(?:\.\d{1,7})?,-?\d{1,3}(?:\.\d{1,7})?$/.test(meet) ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return null;
  const [lat, lng] = meet.split(',').map(Number);
  const [date, time] = at.split('T');
  if (!validMeetingTime(time) || !dates.includes(date) || !isMeetingPointAllowed({ lat, lng }, config)) return null;
  return { coordinate: { lat, lng }, date, time };
}
