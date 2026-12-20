import type { FestivalRulesBlock, FestivalRulesTab } from '@/types';
import reference from '../../../shared/festivalRules.json';
import { usingReferenceRules } from '../../../shared/public-facts';

export function editableRules(rules: FestivalRulesTab[]): FestivalRulesTab[] {
  if (usingReferenceRules(rules)) return reference;
  return /^publication-\d{4}$/.test(rules[0].id) ? rules.slice(1) : rules;
}

function text(form: FormData, key: string) {
  const value = form.get(key);
  if (typeof value !== 'string') throw new Error('Неполная форма. Обновите страницу.');
  return value.trim();
}

function link(value: string) {
  const url = URL.parse(value);
  if (!url || url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Используйте полные ссылки https без логина и пароля.');
  }
  return value;
}

function readBlock(form: FormData, key: string): FestivalRulesBlock | null {
  const title = text(form, key + '.title');
  const lines = (field: string) => text(form, key + field).split(/\r?\n/).map(item => item.trim()).filter(Boolean);
  const paragraphs = lines('.paragraphs');
  const items = lines('.items');
  const label = text(form, key + '.label');
  const url = text(form, key + '.url');
  if (!!label !== !!url) throw new Error('Для ссылки нужно заполнить адрес и подпись.');
  if (!title && !paragraphs.length && !items.length && !url) return null;
  return {
    title: title || undefined, paragraphs, items, important: form.has(key + '.important'),
    link: url ? { label, url: link(url) } : undefined,
  };
}

export function readRules(form: FormData, rules: FestivalRulesTab[], year: number): FestivalRulesTab[] {
  const source = link(text(form, 'source'));
  const checked = text(form, 'checked');
  if (!/^\d{4}-\d\d-\d\d$/.test(checked) || !Number.isFinite(Date.parse(checked)) ||
      new Date(checked).toISOString().slice(0,10) !== checked || checked > new Date(Date.now() + 4 * 3600000).toISOString().slice(0,10)) {
    throw new Error('Укажите дату проверки правил у организатора.');
  }
  const tabs = editableRules(rules).map((tab, i) => {
    const label = text(form, 'label' + i);
    const blocks = Array.from({ length: tab.blocks.length + 1 }, (_, j) => readBlock(form, i + '.' + j))
      .filter((block): block is FestivalRulesBlock => !!block);
    if (!label || !blocks.length) throw new Error('У каждой вкладки должно быть название и хотя бы один заполненный блок.');
    return { id: tab.id, label, blocks };
  });
  if (!tabs.length) throw new Error('Нет заполненных разделов.');
  const history = rules[0]?.id === 'publication-' + year ? rules[0].blocks.find(b => b.items)?.items ?? [] : [];
  const published = new Date().toISOString();
  return [{ id: 'publication-' + year, label: 'Посещение', blocks: [
    { title: `Правила Улетай ${year}`, paragraphs: [`Проверено ${checked.split('-').reverse().join('.')}`], link: { label: 'Источник правил', url: source } },
    { title: 'Обновления', items: [`${published.slice(0,10)} — ${text(form, 'change') || 'Публикация правил'}`, ...history].slice(0,10) },
  ] }, ...tabs];
}
