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
  return name.toLocaleLowerCase('ru').replace(/\s+/g, ' ').trim();
}

export function getHeadlinerDisplayAlternateNames(headliner: Headliner): string[] {
  const mainKey = normalizeDisplayNameKey(headliner.name);
  const names: string[] = [];

  for (const alternateName of headliner.alternateNames ?? []) {
    const trimmed = alternateName.trim();
    if (!trimmed || normalizeDisplayNameKey(trimmed) === mainKey) {
      continue;
    }
    if (!names.some((item) => normalizeDisplayNameKey(item) === normalizeDisplayNameKey(trimmed))) {
      names.push(trimmed);
    }
  }

  return names;
}
