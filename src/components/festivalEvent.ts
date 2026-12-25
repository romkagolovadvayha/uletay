import type { getEventTiming } from '../utils/performanceTime';

export type FestivalEventProps = ReturnType<typeof getEventTiming> & {
  artist: string;
  startTime: string;
  endTime: string;
  subtitle: string;
  imageUrl?: string;
  label?: string;
  saved: boolean;
  home?: boolean;
  plan?: boolean;
  conflict?: string;
  href?: string;
  onPress: () => void;
  onToggleFavorite?: () => void;
};

function timeUntil(minutes: number) {
  if (minutes < 60) return minutes + ' мин';
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return days + ' дн.' + (hours % 24 ? ' ' + (hours % 24) + ' ч' : '');
  return hours + ' ч' + (minutes % 60 ? ' ' + (minutes % 60) + ' мин' : '');
}

export function eventCopy(event: FestivalEventProps) {
  const { status, remainingMinutes, label } = event;
  const time = `${event.startTime}–${event.endTime}`;
  const live = status === 'live';
  const state = live ? 'LIVE' : status === 'past' ? 'Завершено' : label ?? 'Скоро';
  const countdown = live
    ? `ещё ${remainingMinutes} мин`
    : status === 'upcoming' && (event.plan || remainingMinutes <= 30)
      ? `через ${timeUntil(remainingMinutes)}`
      : '';
  const accessible = [
    event.artist, time, event.subtitle, state, countdown, event.conflict,
    event.home && event.saved && state !== 'В плане' ? 'В плане' : '',
  ].filter(Boolean).join(', ');
  return { time, live, state, countdown, accessible };
}
