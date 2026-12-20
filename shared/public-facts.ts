import referenceRules from './festivalRules.json';

// This label also fits legacy clients which display ageRating verbatim in the hero.
export const FAMILY_LABEL = 'Можно с детьми';
export const FAMILY_POLICY = 'На фестиваль можно с детьми. Ограничение 18+ действует только на отдельные выступления. Несовершеннолетним нельзя присутствовать на этих концертах даже в сопровождении взрослых.';
export const RULES_SOURCE = 'https://vk.ru/@uletayfest-pravila-i-byt';
export const AGE_SOURCE = 'https://t.me/uletayfest/1209';
export const VENUE = '«Улетай поле», село Лагуново, Сарапульский район, Удмуртия';
export const FIELD = { latitude: 56.608334, longitude: 53.622045 };
export const MENU_NOTICE = 'Меню и цены приведены для ориентира. Сезон и актуальную стоимость уточняйте у точки питания.';

export function publicFestival<T extends { ageRating: string; year: number }>(festival: T): T {
  return festival.year === 2027 ? { ...festival, ageRating: FAMILY_LABEL } : festival;
}

type RuleBlock = { title?: string; paragraphs?: string[]; items?: string[]; important?: boolean; link?: { label: string; url: string } };
type RuleTab = { id: string; label: string; blocks: RuleBlock[] };
const noteTitle = 'Справочная памятка';
export function usingReferenceRules(rules?: RuleTab[], year?: number) {
  if (!rules?.length || rules[0].blocks[0]?.title === noteTitle) return true;
  const season = rules[0].id.match(/^publication-(\d{4})$/)?.[1];
  return Boolean(year && season && year !== Number(season));
}

// Old clients cannot display new metadata fields. Keep source and limitations
// inside ordinary blocks and preserve the established tab IDs and ordering.
export function publicRules(rules: RuleTab[] = [], year = 2027): RuleTab[] {
  const fallback = usingReferenceRules(rules, year);
  const source = fallback ? referenceRules : rules;
  const intro: RuleBlock[] = fallback ? [{
    title: noteTitle, important: true,
    paragraphs: ['Подробные правила этого сезона пока не опубликованы в гиде. Перед поездкой сверьте условия, цены и документы с организатором.'],
    link: { label: 'Правила организатора', url: RULES_SOURCE },
  }] : [];
  if (year === 2027 && !source.some(tab => tab.blocks.some(block => block.paragraphs?.includes(FAMILY_POLICY)))) {
    intro.push({
      important: true, title: 'С детьми на Улетай', paragraphs: [FAMILY_POLICY],
      link: { label: 'Разъяснение фестиваля об ограничении 18+', url: AGE_SOURCE },
    });
  }
  return intro.length ? source.map((tab, i) => i === 0 ? { ...tab, blocks: [...intro, ...tab.blocks] } : tab) : rules;
}

const wishText = /(?:Артист из пожеланий сообщества\.\s*)?Участие в фестивале не подтверждено\.?/gi;
export function publicArtists<T extends { name: string; years: number[]; description: string }>(artists: T[]): T[] {
  return artists.map(artist => {
    if (!artist.years.length) return artist;
    const description = artist.description.replace(wishText, '').trim() || artist.name;
    return description === artist.description ? artist : { ...artist, description };
  });
}
