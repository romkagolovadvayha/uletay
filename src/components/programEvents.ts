import type { AppData, AutographSession, SchedulePerformance, StageId } from '../types';
import { getCurrentFestivalDayDate, getFestivalDayDate } from '../utils/festivalTime';
import { resolveLinkedArtist, resolveLinkedImageUrl } from '../utils/headlinersCore';
import type { getEventTiming } from '../utils/performanceTime';

export const programTabs = [
  { id: 'schedule', label: 'Расписание' },
  { id: 'autographs', label: 'Автографы' },
  { id: 'plan', label: 'Мой план' },
  { id: 'now', label: 'Сейчас' },
] as const;

export type ProgramView = (typeof programTabs)[number]['id'];

export function programView(value?: string): ProgramView {
  return programTabs.find((tab) => tab.id === value)?.id ?? 'schedule';
}

export type ProgramFilters = { stage: StageId | 'all'; saved: boolean };
export const defaultFilters: ProgramFilters = { stage: 'all', saved: false };

export type ProgramEvent = (SchedulePerformance | AutographSession) & {
  kind: 'performance' | 'autograph';
  key: string;
  day: string;
  saved: boolean;
  place: string;
  search: string;
};

type Favorites = {
  isFavorite: (id: string) => boolean;
  isAutographFavorite: (id: string) => boolean;
};

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

export function autographLocation(location?: string) {
  const place = location?.trim();
  return place && normalize(place) !== 'палаточный городок' ? place : '';
}

export function autographProgramLabel(location?: string) {
  if (!location?.trim()) return 'Автограф-сессия';
  const place = autographLocation(location);
  return place ? 'Автографы · ' + place : 'Автографы';
}

export function buildProgram(
  data: Pick<AppData, 'festival' | 'stages' | 'schedule' | 'autographs' | 'headliners'>,
  favorites?: Favorites,
): ProgramEvent[] {
  const events: ProgramEvent[] = [];
  function add(item: SchedulePerformance | AutographSession, kind: ProgramEvent['kind']) {
    const day = getFestivalDayDate(item.date, item.startTime);
    if (day < data.festival.startDate || day > data.festival.endDate) return;
    const stage = data.stages.find((entry) => entry.id === item.stageId)?.name ?? item.stageId;
    const artist = resolveLinkedArtist(item, data.headliners) || item.artist;
    const location = 'location' in item ? item.location?.trim() : undefined;
    const place = kind === 'performance' ? stage : autographProgramLabel(location);
    events.push({
      ...item,
      kind,
      day,
      artist,
      place,
      key: kind + ':' + item.id,
      saved: favorites ? (kind === 'performance' ? favorites.isFavorite(item.id) : favorites.isAutographFavorite(item.id)) : false,
      imageUrl: resolveLinkedImageUrl(item, data.headliners),
      search: normalize([artist, item.artist, place, stage, location].filter(Boolean).join(' ')),
    });
  }
  data.schedule.forEach((item) => add(item, 'performance'));
  data.autographs.forEach((item) => add(item, 'autograph'));
  // Festival-local calendar dates keep post-midnight events after the evening sets.
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

export function selectProgram(
  program: ProgramEvent[],
  view: ProgramView,
  filters: ProgramFilters,
  query: string,
) {
  const dated = view === 'schedule' || view === 'autographs';
  const season = dated
    ? program.filter((item) => item.kind === (view === 'schedule' ? 'performance' : 'autograph'))
    : program;
  const scoped = view === 'plan' ? season.filter((item) => item.saved) : season;
  const needle = normalize(query);
  const matches = scoped.filter(
    (item) =>
      (filters.stage === 'all' || filters.stage === item.stageId) &&
      (!filters.saved || item.saved) &&
      (!needle || item.search.includes(needle)),
  );
  return { dated, published: season.length > 0, available: scoped.length > 0, matches };
}

export type TimedEvent = ProgramEvent & ReturnType<typeof getEventTiming>;

// Events are ordered by start time. An ongoing set can outlast another
// event that started later, so only future starts belong below the line.
export function planTimeline<T extends TimedEvent>(items: T[], now: Date, showPast = false) {
  const visible = showPast ? items : items.filter((item) => item.status !== 'past');
  if (!items.length || items[0].day !== getCurrentFestivalDayDate(now)) return visible;
  const upcoming = visible.findIndex((item) => item.status === 'upcoming');
  const index = upcoming === -1 ? visible.length : upcoming;
  return [...visible.slice(0, index), { kind: 'now', key: 'now' } as const, ...visible.slice(index)];
}

export type EventGroup = { day?: string; period?: 'live' | 'upcoming'; items: TimedEvent[] };

export function programGroups(events: TimedEvent[], view: ProgramView): EventGroup[] {
  if (view === 'now') {
    const live = events.filter((item) => item.status === 'live');
    const next = events.filter((item) => item.status === 'upcoming');
    // Keep simultaneous starts together, even at the end of the preview.
    const upcoming = next.filter((item) => item.day === next[0]?.day);
    const last = upcoming[4];
    const groups: EventGroup[] = [];
    if (live.length) groups.push({ period: 'live', items: live });
    if (upcoming.length) {
      const items = last
        ? upcoming.filter(
            (item) =>
              item.date < last.date || (item.date === last.date && item.startTime <= last.startTime),
          )
        : upcoming;
      groups.push({ period: 'upcoming', day: items[0].day, items });
    }
    return groups;
  }
  const groups: EventGroup[] = [];
  for (const event of events) {
    const previous = groups[groups.length - 1];
    if (previous?.day === event.day) previous.items.push(event);
    else groups.push({ day: event.day, items: [event] });
  }
  return groups;
}
