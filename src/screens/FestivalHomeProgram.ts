import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { autographProgramLabel } from '../components/programEvents';
import type { useFavorites } from '../hooks/useFavorites';
import type { RootTabParamList } from '../navigation/types';
import { getHomeHeroEyebrow } from '../theme/homeHero';
import { favoriteKey } from '../utils/favoriteKeys';
import { getFestivalDateString } from '../utils/festivalTime';
import { getEventTiming } from '../utils/performanceTime';
import {
  formatDayMonthLabel,
  getEndDateTime,
  isFestivalFinished,
  isFestivalOngoing,
  parseDateTime,
} from '../utils/scheduleHelpers';
import type { FestivalHomeModel } from './festivalHomeModel';

type HomeEvent = { id: string; kind: 'performance' | 'autograph' };

export function homeEventActions(
  navigation: Pick<BottomTabNavigationProp<RootTabParamList, 'HomeTab'>, 'navigate'>,
  favorites: Pick<ReturnType<typeof useFavorites>, 'toggleFavorite' | 'toggleAutographFavorite'>,
) {
  return {
    open({ id, kind }: HomeEvent) {
      // Start at the detail even if Schedule was mounted earlier. Back then
      // follows the tab history to Home instead of opening a stale list.
      const detail = kind === 'performance'
        ? { name: 'LiveDetail' as const, params: { performanceId: id } }
        : { name: 'AutographDetail' as const, params: { sessionId: id } };
      navigation.navigate('ScheduleTab', { state: { index: 0, routes: [detail] } });
    },
    toggle({ id, kind }: HomeEvent) {
      if (kind === 'performance') favorites.toggleFavorite(id);
      else favorites.toggleAutographFavorite(id);
    },
  };
}

export type HomeEventActions = ReturnType<typeof homeEventActions>;

export function festivalPhase(model: FestivalHomeModel, now: Date) {
  const { startDate, endDate } = model.festival;
  if (isFestivalFinished(startDate, endDate, [...model.schedule, ...model.autographs], now)) {
    return 'after';
  }
  return isFestivalOngoing(startDate, endDate, now) ? 'during' : 'before';
}

export function getFestivalHomeHero(model: FestivalHomeModel, now: Date, favoriteKeys: string[]) {
  const phase = festivalPhase(model, now);
  const eyebrow = phase === 'after'
    ? 'Спасибо за этот фестиваль'
    : phase === 'during' ? 'Фестиваль идёт' : getHomeHeroEyebrow(model.festival);

  return {
    eyebrow,
    intro: phase === 'before' ? 'Увидимся на' : null,
    // Keep the year in its own text node for the original web font spacing.
    titleParts: ['Улетай ', model.festival.year] as const,
    finished: phase === 'after',
    // An empty list during the festival still shows the program links.
    program: getFestivalHomeProgram(model, now, favoriteKeys, phase),
  };
}

export function getFestivalHomeProgram(
  model: FestivalHomeModel,
  now: Date,
  favoriteKeys: string[],
  phase = festivalPhase(model, now),
) {
  if (phase !== 'during') return null;
  const { schedule, stages, autographs } = model;

  const favorites = new Set(favoriteKeys);
  const slots = [
    ...schedule.map((item) => ({ item, kind: 'performance' as const })),
    ...autographs.map((item) => ({ item, kind: 'autograph' as const })),
  ]
    .map(({ item, kind }) => {
      const key = favoriteKey(kind, item.id);
      const saved = favorites.has(key);
      const start = parseDateTime(item.date, item.startTime);
      const end = getEndDateTime(item.date, item.startTime, item.endTime);
      const timing = getEventTiming(start, end, now);
      const priority = saved ? 2 : favorites.has(favoriteKey('artist', item.headlinerId)) ? 1 : 0;
      return { item, kind, key, saved, timing, priority, time: start.getTime() };
    })
    .filter((slot) => slot.timing.status !== 'past')
    .sort((a, b) => a.time - b.time || b.priority - a.priority);

  // A favorite gets its own row without displacing the next event.
  // Prefer saved items and artists when several events run simultaneously.
  const live = slots.filter((slot) => slot.timing.status === 'live').sort((a, b) => b.priority - a.priority)[0];
  const next = slots.find((slot) => slot.timing.status === 'upcoming');
  const saved = slots.find((slot) => slot.saved && slot !== live && slot !== next);
  const featured = saved?.timing.status === 'live' ? [live, saved, next] : [live, next, saved];
  const today = getFestivalDateString(now);
  return featured.flatMap((slot) => {
    if (!slot) return [];
    const { item } = slot;
    const stage = stages.find((value) => value.id === item.stageId);
    const place =
      slot.kind === 'autograph'
        ? autographProgramLabel('location' in item ? item.location : undefined)
        : stage?.shortName || stage?.name;
    const subtitle = [item.date !== today ? formatDayMonthLabel(item.date) : null, place]
      .filter(Boolean)
      .join(' · ');
    return [
      {
        key: slot.key,
        id: item.id,
        kind: slot.kind,
        label: slot === saved ? 'В плане' : slot === next ? 'Далее' : undefined,
        startTime: item.startTime,
        endTime: item.endTime,
        artist: item.artist,
        imageUrl: item.imageUrl,
        subtitle,
        saved: slot.saved,
        ...slot.timing,
      },
    ];
  });
}
