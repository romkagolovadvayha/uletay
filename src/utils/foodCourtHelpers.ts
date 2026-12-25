import type { FoodCourtVendor } from '../types';

export type FoodCourtCategory = 'hot' | 'drinks' | 'desserts';
export type FoodCourtFilter = FoodCourtCategory | 'all';

export const FOOD_COURT_CATEGORIES: { id: FoodCourtFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'hot', label: 'Горячее' },
  { id: 'drinks', label: 'Напитки' },
  { id: 'desserts', label: 'Десерты' },
];

export function getFoodCourtCategoryLabel(category: FoodCourtCategory): string {
  return FOOD_COURT_CATEGORIES.find((item) => item.id === category)?.label ?? category;
}

export function getFoodCourtPriceLabel(vendor: { priceRange?: string; priceFrom: string }): string {
  return vendor.priceRange ?? vendor.priceFrom;
}

export function splitFoodCourtMenuTitle(value: string): { title: string; subtitle?: string } {
  const match = value.match(/^(.+?)\s*\(([^()]+)\)\s*$/u);
  if (!match) return { title: value };
  const subtitle = match[2].trim();
  return { title: match[1].trim(), subtitle: subtitle.charAt(0).toLocaleUpperCase('ru-RU') + subtitle.slice(1) };
}

const normalizeFood = (text: string) => text.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');

export function minMenuPrice(price?: string) {
  const numbers = price?.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').match(/\d+/g)?.map(Number);
  return numbers?.length ? Math.min(...numbers) : Infinity;
}

export function findFood(vendors: FoodCourtVendor[], category: FoodCourtFilter, query: string, budget: number) {
  const words = normalizeFood(query).split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every(word => normalizeFood(text).includes(word));
  return vendors.flatMap(vendor => {
    if (category !== 'all' && vendor.category !== category) return [];
    const menu = vendor.menu?.flatMap(section => section.items.map(item => ({
      item, match: matches([section.title, item.name, item.description].join(' ')),
      price: minMenuPrice(item.price),
    }))) ?? [];
    const cheap = menu.filter(row => !budget || row.price <= budget);
    const dish = cheap.filter(row => row.match).sort((a,b) => a.price - b.price)[0];
    const byName = matches(vendor.name);
    if (!dish && !byName && (budget || !matches(vendor.description))) return [];
    if (budget && !cheap.length && (menu.length || minMenuPrice(vendor.priceFrom) > budget)) return [];
    const relevant = words.length && !byName ? dish : budget ? cheap.sort((a,b) => a.price - b.price)[0] : undefined;
    return [{ vendor, dish: relevant?.item }];
  });
}
