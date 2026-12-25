import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { NavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  autographLocation,
  defaultFilters,
  planTimeline,
  programGroups,
  programView,
  selectProgram,
  type ProgramEvent,
  type ProgramFilters,
  type ProgramView,
} from '../components/programEvents';
import { useAppData } from '../context/DataContext';
import { useProgramNotice } from './useProgramNotice';
import type { RootTabParamList, ScheduleStackParamList } from '../navigation/types';
import type { StageId } from '../types';
import {
  formatDayMonthLabel,
  formatFestivalClock,
  getEndDateTime,
  getFestivalDates,
  parseDateTime,
} from '../utils/scheduleHelpers';
import { planConflictLabels } from '../utils/planChanges';
import { getEventTiming } from '../utils/performanceTime';
import { useFavorites } from './useFavorites';
import { useFestivalSelectedDate } from './useFestivalSelectedDate';
import { useNow } from './useNow';

export type ProgramProps = {
  navigation: Pick<NativeStackNavigationProp<ScheduleStackParamList>, 'navigate' | 'getParent'>;
  view?: ProgramView;
  onChangeView?: (view: ProgramView) => void;
  initialDate?: string;
  initialStage?: StageId;
};

const previewCopy = {
  schedule: {
    title: 'Расписание готовится',
    description:
      'Здесь появится время выступлений по дням и сценам. Пока можно познакомиться с артистами фестиваля.',
  },
  autographs: {
    title: 'Встречи с артистами',
    description:
      'Время и место автограф-сессий появятся здесь. После публикации встречи можно будет добавить в свой план.',
  },
  plan: {
    title: 'Собери свой план',
    description:
      'Отметь любимых артистов, и после публикации расписания их выступления появятся здесь.',
  },
  now: {
    title: 'Что идёт сейчас',
    description:
      'Во время фестиваля здесь будут выступления и встречи, которые уже идут или скоро начнутся.',
  },
};

type ViewOptions = { query: string; search: boolean; filters: ProgramFilters };
const defaultOptions: ViewOptions = { query: '', search: false, filters: defaultFilters };

export function useFestivalProgram({
  navigation,
  view: routeView,
  onChangeView,
  initialDate,
  initialStage,
}: ProgramProps) {
  const { data, dataSource, isInitialLoading } = useAppData();
  const { festival } = data;
  const favorites = useFavorites();
  const now = useNow(15000);
  // Returning to the program tab should re-anchor the schedule. Popping an
  // artist detail in the same stack should keep the user's scroll position.
  const [tabVisit, setTabVisit] = useState(0);
  useEffect(() => {
    const tabs = navigation.getParent<NavigationProp<RootTabParamList>>();
    return tabs?.addListener('focus', () => setTabVisit((visit) => visit + 1));
  }, [navigation]);
  const view = programView(routeView);
  const [date, setDate] = useFestivalSelectedDate(
    festival.startDate,
    festival.endDate,
    now,
    initialDate,
    dataSource === 'demo',
  );
  const dates = useMemo(
    () => getFestivalDates(festival.startDate, festival.endDate),
    [festival.startDate, festival.endDate],
  );
  // Searching the lineup must not silently narrow the user's saved plan or the live list.
  const [options, setOptions] = useState<Partial<Record<ProgramView, ViewOptions>>>(() => ({
    schedule: { ...defaultOptions, filters: { stage: initialStage ?? 'all', saved: false } },
  }));
  const { query, filters, search } = options[view] ?? defaultOptions;
  const update = (change: Partial<ViewOptions>) =>
    setOptions((current) => ({
      ...current,
      [view]: { ...defaultOptions, ...current[view], ...change },
    }));
  const deferredQuery = useDeferredValue(query);
  const [pastByDay, setPastByDay] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState(defaultFilters);
  const [panel, setPanel] = useState<'filters' | 'notifications' | null>(null);
  const selectedStage = data.stages.find((item) => item.id === filters.stage);
  const stages = selectedStage ? [selectedStage] : data.stages;
  const saved = filters.saved && view !== 'plan';
  const filtered = !!selectedStage || saved;
  const hasFilters = filtered || !!deferredQuery.trim();
  const { program, planEvents } = favorites;
  const overlaps = useMemo(() => {
    if (view !== 'plan') return null;
    return planConflictLabels(planEvents);
  }, [planEvents, view]);
  const { published, available, dated, matches } = selectProgram(
    program,
    view,
    { stage: selectedStage?.id ?? 'all', saved },
    deferredQuery,
  );
  const loading = (isInitialLoading && !published) || ((saved || view === 'plan') && !favorites.isReady);
  const preview = !loading && !published;
  const items = dated ? matches.filter((item) => item.day === date) : matches;
  const groups =
    view === 'schedule'
      ? []
      : programGroups(
          items.map((item) => {
            const start = parseDateTime(item.date, item.startTime);
            const end = getEndDateTime(item.date, item.startTime, item.endTime);
            return { ...item, ...getEventTiming(start, end, now) };
          }),
          view,
        );
  const matchedCount =
    view === 'schedule' ? items.length : groups.reduce((total, group) => total + group.items.length, 0);
  const hidden = view === 'plan'
    ? groups.flatMap(group => group.items.filter(item => item.status === 'past' && !pastByDay[item.day]))
    : [];
  const count = matchedCount - hidden.length;
  const showTools = published && available && !loading;
  const alternateDay =
    dated && !count ? (matches.find((item) => item.day > date)?.day ?? matches[0]?.day) : undefined;
  const openLineup = () =>
    navigation
      .getParent<NavigationProp<RootTabParamList>>()
      ?.navigate('HeadlinersTab', { screen: 'HeadlinersMain', params: { year: String(festival.year) } });
  const closeSearch = () => update({ search: false, query: '' });
  const reset = () => update({ filters: defaultFilters, query: '' });
  const changeView = (next: ProgramView) => {
    if (next === view) return;
    if (onChangeView) onChangeView(next);
    else navigation.navigate('ScheduleMain', { view: next });
  };
  const browse = program.some((item) => item.kind === 'performance') ? 'schedule' : 'autographs';
  const browseAction = {
    label: browse === 'schedule' ? 'Открыть расписание' : 'Открыть автографы',
    run: () => {
      setOptions((current) => ({ ...current, [browse]: defaultOptions }));
      changeView(browse);
    },
  };
  const empty = (): {
    title: string;
    description?: string;
    action?: { label: string; run: () => void };
  } => {
    if (loading) return { title: 'Загружаем программу…' };
    if (preview && view === 'plan' && data.headliners.some(
      artist => artist.years.includes(festival.year) && favorites.isArtistFavorite(artist.id),
    )) return {
      title: 'Ждём расписание',
      description: 'Выступления избранных артистов появятся здесь автоматически.',
      action: { label: 'Смотреть артистов', run: openLineup },
    };
    if (preview)
      return { ...previewCopy[view], action: { label: 'Смотреть артистов', run: openLineup } };
    if (view === 'plan' && !available)
      return {
        title: 'В плане пока пусто',
        description: 'Нажми на сердечко у артиста, выступления или автограф-сессии.',
        action: browseAction,
      };
    if (!count && hidden.length)
      return {
        title: 'События уже завершились',
        description: hasFilters ? 'Все найденные события скрыты.' : 'Прошедшие события скрыты из плана.',
        action: {
          label: 'Показать прошедшие',
          run: () => setPastByDay(current => {
            const expanded = { ...current };
            for (const event of hidden) expanded[event.day] = true;
            return expanded;
          }),
        },
      };
    if (alternateDay)
      return {
        title: hasFilters
          ? 'На этот день ничего не найдено'
          : view === 'schedule'
            ? 'В этот день нет выступлений'
            : 'В этот день нет автограф-сессий',
        action: {
          label: 'Показать ' + formatDayMonthLabel(alternateDay),
          run: () => setDate(alternateDay),
        },
      };
    if (hasFilters)
      return {
        title: 'Ничего не найдено',
        description: 'Попробуй другой запрос или сбрось фильтры.',
        action: { label: 'Сбросить фильтры', run: reset },
      };
    return { title: 'Все события завершились', action: browseAction };
  };
  const { active, newsDialog, newsLabel } = useProgramNotice(
    festival.year,
    view === 'autographs' ? 'autographs' : 'schedule',
    panel === 'notifications' && preview,
    () => setPanel(null),
  );
  const summary = [hidden.length ? `Показано ${count} из ${matchedCount}` : 'Показано ' + count, saved ? 'Мой план' : null, selectedStage?.name]
    .filter(Boolean)
    .join(' · ');
  const filterDialog = {
    open: panel === 'filters',
    title: 'Фильтры расписания',
    onClose: () => setPanel(null),
    actions: [
      { label: 'Сбросить', onPress: () => setDraft(defaultFilters) },
      {
        label: 'Показать',
        tone: 'primary' as const,
        onPress: () => {
          update({ filters: draft });
          setPanel(null);
        },
      },
    ],
  };
  const grid = {
    tabVisit,
    performances: items,
    stages,
    selectedDate: date,
    now,
    isFavorite: favorites.isFavorite,
    onToggleFavorite: favorites.toggleFavorite,
    onPressPerformance: (performanceId: string) => navigation.navigate('LiveDetail', { performanceId }),
  };
  const open = (event: ProgramEvent) =>
    event.kind === 'performance'
      ? grid.onPressPerformance(event.id)
      : navigation.navigate('AutographDetail', { sessionId: event.id });
  const toggle = (event: ProgramEvent) =>
    event.kind === 'performance'
      ? favorites.toggleFavorite(event.id)
      : favorites.toggleAutographFavorite(event.id);
  const sections = groups.map((group) => {
    const title =
      group.period === 'live'
        ? 'Идут сейчас'
        : (group.period === 'upcoming' ? 'Дальше · ' : '') +
          (group.day ? formatDayMonthLabel(group.day) : '');
    const next = group.items.find((item) => item.status === 'upcoming');
    const items = group.items.map((item) => {
      const isNext = item.date === next?.date && item.startTime === next.startTime;
      const place = view === 'autographs'
        ? autographLocation('location' in item ? item.location : undefined)
        : item.place;
      return {
        ...item,
        label: isNext ? 'Далее' : 'Скоро',
        plan: view === 'plan',
        conflict: overlaps?.get(item.key),
        subtitle: [place, item.date !== item.day ? formatDayMonthLabel(item.date) : null]
          .filter(Boolean)
          .join(' · '),
      };
    });
    // Keep the date heading and its checkbox even when every event is hidden.
    const day = group.day;
    const past = view === 'plan' && day && items.some((item) => item.status === 'past')
      ? {
          checked: !!pastByDay[day],
          label: `Прошедшие, ${title}`,
          toggle: () => setPastByDay((current) => ({ ...current, [day]: !current[day] })),
        }
      : null;
    return { title, past, items: view === 'plan' ? planTimeline(items, now, past?.checked) : items };
  });
  return {
    view,
    changeView,
    festival,
    date,
    dates,
    setDate,
    showDates: dated && published,
    search,
    query,
    closeSearch,
    setSearch: (open: boolean) => update({ search: open }),
    setQuery: (value: string) => update({ query: value }),
    searchLabel: view === 'schedule' ? 'Найти выступление' : 'Артист или место',
    showTools,
    stages: data.stages,
    filtered,
    hasFilters,
    summary,
    reset,
    draft,
    setDraft,
    filterDialog,
    openFilters: () => {
      setDraft(filters);
      setPanel('filters');
    },
    newsDialog,
    newsLabel,
    active,
    openNews: () => setPanel('notifications'),
    loading,
    preview,
    empty: empty(),
    count,
    grid,
    sections,
    open,
    toggle,
    clock: formatFestivalClock(now),
  };
}

export type FestivalProgram = ReturnType<typeof useFestivalProgram>;
