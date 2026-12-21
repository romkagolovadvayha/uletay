import type { AdminTab, AppData } from '@/types';
import type { AdminUser } from './admin-access';

export const adminSections = [
  {
    key: 'overview',
    label: 'Обзор',
    icon: 'grid',
    group: 'Рабочее пространство',
    description: 'Всё важное о содержимом приложения — в одном месте.',
  },
  {
    key: 'schedule',
    label: 'Расписание',
    icon: 'calendar',
    group: 'Программа',
    description: 'Выступления, даты и время выхода на сцену.',
  },
  {
    key: 'headliners',
    label: 'Артисты',
    icon: 'star',
    group: 'Программа',
    description: 'Фотографии, описания и годы участия.',
  },
  {
    key: 'autographs',
    label: 'Автограф-сессии',
    icon: 'autographs',
    group: 'Программа',
    description: 'Встречи с артистами и места проведения.',
  },
  {
    key: 'stages',
    label: 'Сцены',
    icon: 'stages',
    group: 'Программа',
    description: 'Названия и цвета сцен в приложении.',
  },
  {
    key: 'map',
    label: 'Карта территории',
    icon: 'map',
    group: 'Площадка',
    description: 'Объекты, маршруты и схема фестиваля.',
  },
  {
    key: 'foodcourt',
    label: 'Фудкорт',
    icon: 'food',
    group: 'Площадка',
    description: 'Точки питания, меню, цены и часы работы.',
  },
  {
    key: 'push',
    label: 'Уведомления',
    icon: 'bell',
    group: 'Управление',
    description: 'Сообщения подписчикам и история отправок.',
  },
  {
    key: 'festival',
    label: 'Настройки фестиваля',
    icon: 'festival',
    group: 'Управление',
    description: 'Название, даты, место проведения и оформление.',
  },
  {
    key: 'app-feedback', label: 'Отзывы о приложении', icon: 'star', group: 'Управление',
    description: 'Личные отзывы о том, насколько удобно пользоваться приложением. Их видит только команда.',
  },
  {
    key: 'app-updates', label: 'Обновления приложения', icon: 'upload', group: 'Управление',
    description: 'Версии приложения и напоминания об обновлении в каждом магазине.',
  },
  {
    key: 'access', label: 'Доступы', icon: 'users', group: 'Управление',
    description: 'Команда, вход через VK и управление доступом к админке.',
  },
] as const;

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
      for (const key of ['q', 'year', 'stage', 'date', 'category']) {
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
export function canOpenAdminTab(tab: AdminTab, role: AdminUser['role']) {
  return role === 'owner' || (tab !== 'access' && tab !== 'app-updates');
}

export function buildAdminSearch(data: AppData, role: AdminUser['role'] = 'admin'): AdminSearchItem[] {
  return [
    ...adminSections.filter((section) => canOpenAdminTab(section.key, role)).map((section) => ({
      title: section.label,
      detail: 'Раздел',
      href: adminHref(section.key),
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
