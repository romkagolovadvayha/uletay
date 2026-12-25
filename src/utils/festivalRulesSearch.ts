import type { FestivalRulesTab } from '../types';

function normalize(text: string) {
  return text.toLowerCase().replace(/ё/g, 'е');
}

export function rulesSections(
  tabs: FestivalRulesTab[],
  selected: string,
  query: string,
  linkVisible: (url: string) => boolean,
): FestivalRulesTab[] {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const active = tabs.find(tab => tab.id === selected) ?? tabs[0];
  if (!active) return [];
  return (terms.length ? tabs : [active]).flatMap(tab => {
    const blocks = tab.blocks.filter(block => {
      const link = block.link?.url.trim() && linkVisible(block.link.url) ? block.link.label : '';
      const body = [block.title, ...(block.paragraphs ?? []), ...(block.items ?? []), link].join(' ').trim();
      if (!body) return false;
      const content = normalize(tab.label + ' ' + body);
      return terms.every(term => content.includes(term));
    });
    return blocks.length || !terms.length ? [{ ...tab, blocks }] : [];
  });
}
