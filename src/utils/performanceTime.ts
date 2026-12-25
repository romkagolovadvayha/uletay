import { addDaysToDateString, parseFestivalLocalDateTime } from './festivalTime';

export type TimedStatus = 'live' | 'upcoming' | 'past';

export function parseDateTime(date: string, time: string): Date {
  return parseFestivalLocalDateTime(date, time);
}

export function getEndDateTime(date: string, startTime: string, endTime: string): Date {
  const start = parseDateTime(date, startTime);
  let end = parseDateTime(date, endTime);

  if (end <= start) {
    end = parseDateTime(addDaysToDateString(date, 1), endTime);
  }

  return end;
}

export function getTimedStatus(start: Date, end: Date, now = new Date()): TimedStatus {
  if (now >= start && now < end) {
    return 'live';
  }
  if (now < start) {
    return 'upcoming';
  }
  return 'past';
}

export function getEventTiming(start: Date, end: Date, now: Date) {
  const status = getTimedStatus(start, end, now);
  const elapsed = now.getTime() - start.getTime();
  const duration = end.getTime() - start.getTime();
  const progress = status === 'live' ? elapsed / duration : 0;
  const remaining = status === 'upcoming' ? -elapsed : duration - elapsed;
  return {
    status,
    progress,
    remainingMinutes: status === 'past' ? 0 : Math.ceil(remaining / 60_000),
  };
}

export function sortByStartTime<T extends { date: string; startTime: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => parseDateTime(a.date, a.startTime).getTime() - parseDateTime(b.date, b.startTime).getTime(),
  );
}

export const MAX_PERFORMANCE_DURATION_MINUTES = 60;

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total: number): string {
  const normalized = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function capPerformanceEndTime(startTime: string, endTime: string): string {
  const start = timeToMinutes(startTime);
  let end = timeToMinutes(endTime);
  if (end <= start) {
    end += 24 * 60;
  }
  return minutesToTime(Math.min(end, start + MAX_PERFORMANCE_DURATION_MINUTES));
}

export function getPerformanceDurationMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  let end = timeToMinutes(endTime);
  if (end <= start) {
    end += 24 * 60;
  }
  return Math.min(end - start, MAX_PERFORMANCE_DURATION_MINUTES);
}
