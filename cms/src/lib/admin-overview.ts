import type { AppData } from '@/types';
import { adminHref } from './admin-navigation';

export function buildOverview(data: AppData) {
  const { festival, headliners, schedule, foodcourt, stages, autographs } = data;
  const year = festival.year;
  const inSeason = (item: { date: string }) => item.date.startsWith(year + '-');
  const artists = headliners.filter((a) => a.years.includes(year));
  const shows = schedule.filter(inSeason);
  const sessions = autographs.filter(inSeason);
  const years = new Map<number, { year: number; total: number; first: number }>();
  for (const artist of headliners) {
    const first = Math.min(...artist.years);
    for (const n of new Set(artist.years)) {
      if (n >= year) continue;
      const row = years.get(n) ?? { year: n, total: 0, first: 0 };
      row.total++;
      if (n === first) row.first++;
      years.set(n, row);
    }
  }
  const history = Array.from(years.values()).sort((a, b) => a.year - b.year);
  const programYear = shows.length
    ? year
    : schedule.reduce((last, item) => {
        const y = Number(item.date.slice(0, 4));
        return y < year && y > last ? y : last;
      }, 0);
  const program = schedule.filter((s) => s.date.startsWith(programYear + '-'));
  const stageStats = stages.map((s) => ({
    label: s.shortName,
    count: program.filter((a) => a.stageId === s.id).length,
    href: adminHref('schedule', { stage: s.id, year: String(programYear) }),
  }));
  const foods = (
    [
      ['hot', 'Горячая еда'],
      ['drinks', 'Напитки'],
      ['desserts', 'Десерты'],
    ] as const
  ).map(([type, label]) => ({
    label,
    count: foodcourt.filter((a) => a.category === type).length,
    href: adminHref('foodcourt', { category: type }),
  }));
  const noMenu = foodcourt.filter(
    (a) => !a.menu?.some((section) => section.items.length) && !a.menuImageUrls?.length,
  ).length;
  const noPhoto = artists.filter((a) => !a.imageUrl).length;
  const openArtists = adminHref('headliners', { year: String(year) });
  const points = (data.mapZones?.features.length ?? 0) + (data.mapPois?.features.length ?? 0);
  const tasks = [
    {
      name: 'Расписание на ' + year,
      done: !!shows.length,
      detail: shows.length ? 'Выступления добавлены' : 'Добавьте первое выступление сезона',
      href: adminHref('schedule', shows.length ? { year: String(year) } : { edit: 'new' }),
    },
    {
      name: 'Автограф-сессии',
      done: !!sessions.length,
      detail: sessions.length ? 'Встречи добавлены' : 'Укажите место и время первой встречи',
      href: adminHref('autographs', sessions.length ? { year: String(year) } : { edit: 'new' }),
    },
    {
      name: 'Артисты сезона',
      done: !!artists.length && !noPhoto,
      detail: !artists.length
        ? 'Укажите год участия в карточках артистов'
        : noPhoto
          ? 'Без фотографии · ' + noPhoto
          : 'Карточки с фотографиями',
      href: !artists.length
        ? adminHref('headliners')
        : noPhoto
          ? openArtists + '&status=no-photo'
          : openArtists,
    },
    {
      name: 'Меню фудкорта',
      done: !!foodcourt.length && !noMenu,
      detail: !foodcourt.length
        ? 'Добавьте первую точку питания'
        : noMenu
          ? 'Без меню · ' + noMenu
          : 'У всех точек есть меню',
      href: adminHref('foodcourt', noMenu ? { status: 'no-menu' } : {}),
    },
    {
      name: 'Карта территории',
      done: !!data.festivalMap?.enabled && !!points,
      detail: !data.festivalMap?.enabled
        ? 'Карта выключена'
        : points
          ? 'Карта включена'
          : 'Нанесите объекты на карту',
      href: adminHref('map'),
    },
  ].sort((a, b) => Number(a.done) - Number(b.done));
  return {
    festival,
    history,
    stageStats,
    foods,
    programYear,
    tasks,
    metrics: {
      catalog: headliners.length,
      artists: artists.length,
      shows: shows.length,
      stages: stages.length,
      points,
      paths: data.mapPaths?.features.length ?? 0,
      enabled: !!data.festivalMap?.enabled,
      food: foodcourt.length,
      withMenu: foodcourt.length - noMenu,
      first: artists.filter((a) => Math.min(...a.years) === year).length,
    },
  };
}
export type OverviewModel = ReturnType<typeof buildOverview>;
