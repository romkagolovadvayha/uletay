import type { AdminTab, AppData } from '@/types';
import type { AdminUser } from './admin-access';

export const adminSections = [
  {
    key: 'overview',
    label: 'Обзор',
    icon: 'grid',
    group: 'Фестиваль',
    description: 'Сводка по программе, площадке и задачам команды.',
  },
  {
    key: 'schedule',
    label: 'Расписание',
    icon: 'calendar',
    group: 'Фестиваль',
    description: 'Время выступлений, распределение по сценам и пересечения в программе.',
  },
  {
    key: 'headliners',
    label: 'Артисты',
    icon: 'star',
    group: 'Фестиваль',
    description: 'Состав по годам, фотографии и профили артистов.',
  },
  {
    key: 'autographs',
    label: 'Автограф-сессии',
    icon: 'autographs',
    group: 'Фестиваль',
    description: 'Встречи с артистами, время и место проведения.',
  },
  {
    key: 'stages',
    label: 'Сцены',
    icon: 'stages',
    group: 'Фестиваль',
    description: 'Подписи и цвета сцен в программе и на карте.',
  },
  {
    key: 'map',
    label: 'Карта территории',
    icon: 'map',
    group: 'Площадка',
    description: 'Объекты, зоны и пешеходные маршруты.',
  },
  {
    key: 'foodcourt',
    label: 'Фудкорт',
    icon: 'food',
    group: 'Площадка',
    description: 'Точки питания, меню, цены и время работы.',
  },
  {
    key: 'rules',
    label: 'Правила',
    icon: 'rules',
    group: 'Площадка',
    description: 'Правила посещения и возрастные ограничения для гостей.',
  },
  {
    key: 'push',
    label: 'Уведомления',
    icon: 'bell',
    group: 'Аудитория',
    description: 'Рассылки в приложение и браузеры, аудитория и результаты отправки.',
  },
  {
    key: 'chat',
    label: 'Чат фестиваля',
    icon: 'chat',
    group: 'Аудитория',
    description: 'Жалобы и сообщения участников чата.',
  },
  {
    key: 'app-feedback',
    label: 'Отзывы о приложении',
    icon: 'feedback',
    group: 'Аудитория',
    description: 'Оценки и личные сообщения пользователей для команды.',
  },
  {
    key: 'food-reviews',
    label: 'Отзывы о фудкорте',
    icon: 'review',
    group: 'Аудитория',
    description: 'Жалобы, оценки и отзывы гостей о точках питания.',
  },
  {
    key: 'app-updates',
    label: 'Версии приложения',
    icon: 'upload',
    group: 'Управление',
    description: 'Опубликованные версии и рекомендации по обновлению для каждого магазина.',
  },
  {
    key: 'access',
    label: 'Доступы',
    icon: 'users',
    group: 'Управление',
    description: 'Участники команды, их роли и вход через VK ID.',
  },
  {
    key: 'festival',
    label: 'Настройки',
    icon: 'festival',
    group: 'Управление',
    description: 'Даты, место, условия посещения и оформление главной страницы.',
  },
] as const;

export type SectionKey = (typeof adminSections)[number]['key'];
export function sectionHref(key: SectionKey) {
  if (key === 'chat' || key === 'food-reviews' || key === 'rules') return '/admin/' + key;
  return adminHref(key);
}

export type AdminSearchItem = { title: string; detail: string; href: string; keywords?: string };
export function adminHref(tab: AdminTab, params: Record<string, string | undefined> = {}) {
  const query = new URLSearchParams({ tab });
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return `/admin?${query}`;
}
export const normalizeAdminSearch = (value: string) =>
  value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();

export function adminSaveRedirect(tab: AdminTab, returnTo: string) {
  const params: Record<string, string> = { ok: '1' };
  try {
    const url = new URL(returnTo, 'https://admin.invalid');
    if (
      url.origin === 'https://admin.invalid' &&
      url.pathname === '/admin' &&
      url.searchParams.get('tab') === tab
    ) {
      for (const key of ['q', 'year', 'stage', 'date', 'category', 'page', 'status']) {
        const value = url.searchParams.get(key);
        if (value) params[key] = value.slice(0, 200);
      }
    }
  } catch {
    /* Missing or invalid return paths go to the section list. */
  }
  return adminHref(tab, params);
}
export function matchesAdminSearch(query: string, ...values: (string | undefined)[]) {
  const text = normalizeAdminSearch(values.filter(Boolean).join(' '));
  return normalizeAdminSearch(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function canOpenAdminTab(tab: SectionKey, role: AdminUser['role']) {
  return role === 'owner' || (tab !== 'access' && tab !== 'app-updates');
}

export function buildAdminSearch(data: AppData, role: AdminUser['role'] = 'admin'): AdminSearchItem[] {
  return [
    ...adminSections
      .filter((section) => canOpenAdminTab(section.key, role))
      .map((section) => ({
        title: section.label,
        detail: 'Раздел',
        href: sectionHref(section.key),
        keywords: section.description,
      })),
    ...data.headliners.map((item) => ({
      title: item.name,
      detail: 'Артист',
      href: adminHref('headliners', { edit: item.id }),
      keywords: item.alternateNames?.join(' '),
    })),
    ...data.schedule.map((item) => ({
      title: item.artist,
      detail: `Выступление · ${item.date} · ${item.startTime}`,
      href: adminHref('schedule', { edit: item.id }),
    })),
    ...data.autographs.map((item) => ({
      title: item.artist,
      detail: `Автографы · ${item.date} · ${item.startTime}`,
      href: adminHref('autographs', { edit: item.id }),
    })),
    ...data.foodcourt.map((item) => ({
      title: item.name,
      detail: `Фудкорт · ${item.location}`,
      href: adminHref('foodcourt', { edit: item.id }),
    })),
  ];
}
