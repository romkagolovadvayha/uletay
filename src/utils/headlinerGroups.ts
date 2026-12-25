import type { Headliner } from '../types';
import type { HeadlinerLastFmProfile } from '../types/lastfm';
import { mergeLastFmProfiles } from './lastfmMerge';

import { getHeadlinerGroup } from '../../shared/headliner-groups';

export { getHeadlinerGroup };
export { getHeadlinerGroupPopularity } from '../../shared/headliner-popularity';

export function resolveHeadlinerLastFm(
  headliner: Headliner,
  allHeadliners: Headliner[],
): HeadlinerLastFmProfile | undefined {
  const group = getHeadlinerGroup(allHeadliners, headliner.id);
  const profiles = group
    .map((member) => member.lastfm)
    .filter((profile): profile is HeadlinerLastFmProfile => Boolean(profile));

  if (!profiles.length) {
    return headliner.lastfm;
  }

  return mergeLastFmProfiles(profiles, headliner.name) ?? headliner.lastfm;
}

export function withResolvedHeadlinerLastFm(headliner: Headliner, allHeadliners: Headliner[]): Headliner {
  const lastfm = resolveHeadlinerLastFm(headliner, allHeadliners);
  if (!lastfm) {
    return headliner;
  }
  return { ...headliner, lastfm };
}

function normalizeDisplayNameKey(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[\s.'’«»‐‑–—-]+/gu, '');
}

// The voting import also stores spelling mistakes for search, e.g. Bearwlof.
// Do not repeat the title on cards for a single adjacent letter transposition.
function repeatsTitle(alias: string, title: string) {
  if (alias === title) return true;
  if (alias.length < 5 || alias.length !== title.length) return false;
  let i = 0;
  while (alias[i] === title[i]) i++;
  return alias[i] === title[i + 1] && alias[i + 1] === title[i] && alias.slice(i + 2) === title.slice(i + 2);
}

export function getHeadlinerDisplayAlternateNames(headliner: Pick<Headliner, 'name' | 'alternateNames'>): string[] {
  const titles = [headliner.name, ...headliner.name.split(/\s+\/\s+/)].map(normalizeDisplayNameKey);
  const names: string[] = [];
  const seen = new Set<string>();

  for (const alternateName of headliner.alternateNames ?? []) {
    const trimmed = alternateName.trim();
    const key = normalizeDisplayNameKey(trimmed);
    if (!key || seen.has(key) || titles.some(title => repeatsTitle(key, title))) continue;
    seen.add(key);
    names.push(trimmed);
  }

  return names;
}
