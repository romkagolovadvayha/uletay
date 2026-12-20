import type { FestivalInfo } from '../types';

export { encodeSeoRouteId, decodeSeoRouteId, decodeSeoRouteParam } from '../../shared/route-id';

export function isDateWithinFestival(date: string, festival: FestivalInfo): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date)
    && date >= festival.startDate
    && date <= festival.endDate;
}

function addUtcDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.valueOf())) {
    return date;
  }
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function festivalDateTime(date: string, time: string): string {
  return `${date}T${time}:00+04:00`;
}

export function festivalEndDateTime(date: string, startTime: string, endTime: string): string {
  const endDate = endTime <= startTime ? addUtcDays(date, 1) : date;
  return festivalDateTime(endDate, endTime);
}
