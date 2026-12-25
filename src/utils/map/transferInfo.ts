import type { FestivalRulesBlock, FestivalRulesLink, FestivalRulesTab } from '../../types';

function visibleLink(link: FestivalRulesLink | undefined, allowed: (url: string) => boolean) {
  if (!link?.label.trim() || !link.url.trim()) return;
  try {
    const url = new URL(link.url);
    if (url.protocol !== 'https:' || url.username || url.password || !allowed(url.href)) return;
    return { label: link.label.trim(), url: url.href };
  } catch {
    return;
  }
}

export function transferInfo(rules: FestivalRulesTab[], year: number, allowed: (url: string) => boolean) {
  const result: { outbound: FestivalRulesBlock[]; inbound: FestivalRulesBlock[] } = { outbound: [], inbound: [] };
  // Only a season published through the CMS can provide travel instructions.
  // The first tab contains the source and publication history, not service details.
  if (rules[0]?.id !== 'publication-' + year) return result;
  for (const tab of rules.slice(1)) {
    for (const block of tab.blocks) {
      const title = block.title?.trim() ?? '';
      const key = title.toLowerCase().replace(/ё/g, 'е');
      if (!key || key.match(/\b20\d{2}\b/g)?.some(value => Number(value) !== year)) continue;
      const inbound = /обратн(?:ая дорога|ый путь|ый трансфер|ые рейсы|ый рейс|ые автобусы)|возвращение|как уехать|(?:трансфер|автобус[ы]?|рейс[ы]?) (?:обратно|с фестиваля)/.test(key);
      if (!inbound && !/трансфер|(?:автобус[ы]?|рейс[ы]?) (?:на фестиваль|на [«"]?улетай|до фестиваля)/.test(key)) continue;
      const paragraphs = block.paragraphs?.filter(text => text.trim());
      const items = block.items?.filter(text => text.trim());
      const link = visibleLink(block.link, allowed);
      if (paragraphs?.length || items?.length || link) {
        result[inbound ? 'inbound' : 'outbound'].push({ title, paragraphs, items, link });
      }
    }
  }
  return result;
}
