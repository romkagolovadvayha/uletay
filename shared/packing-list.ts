export type PackingGroup = 'important' | 'camp' | 'clothes' | 'daily' | 'comfort';
export type PackingItem = { id: string; title: string; group: PackingGroup; icon: string; custom?: boolean };
export const PACKING_GROUPS: { id: PackingGroup; title: string; icon: string }[] = [
  { id: 'important', title: 'Самое важное', icon: 'ticket' }, { id: 'camp', title: 'Лагерь', icon: 'tent' },
  { id: 'clothes', title: 'Одежда', icon: 'shirt' }, { id: 'daily', title: 'На каждый день', icon: 'bottle' },
  { id: 'comfort', title: 'Для комфорта', icon: 'sun' },
];
export const PACKING_ITEMS: PackingItem[] = [
  ['ticket', 'Билет офлайн', 'important', 'ticket'], ['documents', 'Документы', 'important', 'document'], ['wallet', 'Карта и наличные', 'important', 'wallet'],
  ['phone', 'Телефон', 'important', 'phone'], ['power', 'Пауэрбанк', 'important', 'battery'], ['cable', 'Кабель зарядки', 'important', 'cable'],
  ['tent', 'Палатка', 'camp', 'tent'], ['sleeping', 'Спальник', 'camp', 'sleeping'], ['mat', 'Коврик', 'camp', 'mat'], ['lamp', 'Фонарик', 'camp', 'lamp'], ['chair', 'Складной стул', 'camp', 'chair'],
  ['raincoat', 'Дождевик', 'clothes', 'rain'], ['warm', 'Тёплая кофта', 'clothes', 'hoodie'], ['shirts', 'Сменная одежда', 'clothes', 'shirt'], ['socks', 'Запасные носки', 'clothes', 'socks'], ['shoes', 'Удобная обувь', 'clothes', 'shoe'], ['hat', 'Головной убор', 'clothes', 'hat'],
  ['water', 'Вода', 'daily', 'bottle'], ['snacks', 'Перекус', 'daily', 'snack'], ['cup', 'Кружка', 'daily', 'cup'], ['brush', 'Щётка и паста', 'daily', 'brush'], ['wipes', 'Влажные салфетки', 'daily', 'wipes'], ['towel', 'Полотенце', 'daily', 'towel'],
  ['glasses', 'Солнцезащитные очки', 'comfort', 'glasses'], ['suncream', 'Крем от солнца', 'comfort', 'sun'], ['repellent', 'Средство от комаров', 'comfort', 'spray'], ['earplugs', 'Беруши', 'comfort', 'ear'], ['medicines', 'Личные лекарства', 'comfort', 'medical'], ['trash', 'Пакеты для мусора', 'comfort', 'bag'],
].map(([id, title, group, icon]) => ({ id, title, group: group as PackingGroup, icon }));
// Existing lists include the camp kit. Profiles filter suggestions only, never
// the visitor's own items or stored checkmarks.
export const CAR_ITEMS: PackingItem[] = [
  { id: 'car-documents', title: 'Документы на машину и права', group: 'important', icon: 'document' },
  { id: 'car-keys', title: 'Ключи от машины', group: 'important', icon: 'wallet' },
  { id: 'car-charger', title: 'Автомобильная зарядка', group: 'important', icon: 'cable' },
];
export const SUGGESTED_ITEMS = [...PACKING_ITEMS, ...CAR_ITEMS];
const OVERNIGHT_ITEMS = new Set(['shirts', 'socks', 'brush', 'towel', 'cup']);
export type PackingTrip = 'day' | 'camp';
export type PackingData = { version: 1; trip?: PackingTrip; byCar?: boolean; checked: string[]; hidden: string[]; custom: PackingItem[] };
export const EMPTY_PACKING_DATA: PackingData = { version: 1, checked: [], hidden: [], custom: [] };
export const PACKING_MAX_CUSTOM = 60;
export function packingTitle(value: string): string {
  const title = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!title || [...title].length > 80) throw Error('Название — от 1 до 80 символов');
  return title;
}
export function parsePackingData(raw: string | null): PackingData {
  try {
    const value = JSON.parse(raw || 'null');
    if (!value || value.version !== 1 || !Array.isArray(value.checked) || !Array.isArray(value.hidden) || !Array.isArray(value.custom)) return { ...EMPTY_PACKING_DATA };
    const custom: PackingItem[] = [];
    for (const item of value.custom.slice(0, PACKING_MAX_CUSTOM)) {
      if (typeof item?.id !== 'string' || !/^custom-[a-z0-9-]{1,70}$/.test(item.id) || custom.some(previous => previous.id === item.id) || typeof item.title !== 'string' || !PACKING_GROUPS.some(group => group.id === item.group)) continue;
      try { custom.push({ id: item.id, title: packingTitle(item.title), group: item.group, icon: 'bag', custom: true }); } catch { /* Ignore corrupt entries, keeping the rest of the list. */ }
    }
    const known = new Set([...SUGGESTED_ITEMS, ...custom].map(item => item.id));
    return { version: 1, trip: value.trip === 'day' ? 'day' : 'camp', byCar: value.byCar === true, checked: [...new Set<string>(value.checked.filter((id: unknown) => typeof id === 'string' && known.has(id)))], hidden: [...new Set<string>(value.hidden.filter((id: unknown) => typeof id === 'string' && SUGGESTED_ITEMS.some(item => item.id === id)))], custom };
  } catch { return { ...EMPTY_PACKING_DATA }; }
}
export function visiblePackingItems(data: PackingData) {
  const defaults = data.trip === 'day'
    ? PACKING_ITEMS.filter(item => item.group !== 'camp' && !OVERNIGHT_ITEMS.has(item.id))
    : PACKING_ITEMS;
  return [...defaults, ...(data.byCar ? CAR_ITEMS : []), ...data.custom].filter(item => !data.hidden.includes(item.id));
}
export function packingProgress(data: PackingData) { const items = visiblePackingItems(data); return { done: items.filter(item => data.checked.includes(item.id)).length, total: items.length }; }
export function packingShareText(data: PackingData, year: number, remaining = false): string {
  const { done, total } = packingProgress(data), items = visiblePackingItems(data).filter(item => !remaining || !data.checked.includes(item.id));
  const sections = PACKING_GROUPS.flatMap(group => { const rows = items.filter(item => item.group === group.id); return rows.length ? [`${group.title}\n${rows.map(item => `${data.checked.includes(item.id) ? '✓' : '☐'} ${item.title}`).join('\n')}`] : []; });
  return [`Собраться на Улетай ${year}`, remaining ? `Осталось собрать: ${total - done}` : `Собрано: ${done} из ${total}`, ...sections, ...(!items.length ? ['Всё собрано!'] : [])].join('\n\n');
}
