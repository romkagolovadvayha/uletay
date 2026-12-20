import type { Headliner } from '@/types';
import type { HeadlinerLastFmProfile } from '@/lastfm-types';
import { indexHeadliners, resolveHeadlinerGroup } from '../../../shared/headliner-groups';
import { mergeLastFmProfiles } from './lastfm-merge';

export function resolveHeadlinerLastFm(
  headliner: Headliner,
  allHeadliners: Headliner[],
): HeadlinerLastFmProfile | undefined {
  return resolveProfile(headliner, indexHeadliners(allHeadliners));
}

function resolveProfile(headliner: Headliner, byId: ReadonlyMap<string, Headliner>) {
  const group = resolveHeadlinerGroup(byId, headliner.id);
  const profiles = group
    .map((member) => member.lastfm)
    .filter((profile): profile is HeadlinerLastFmProfile => Boolean(profile));

  if (!profiles.length) {
    return headliner.lastfm;
  }

  return mergeLastFmProfiles(profiles, headliner.name) ?? headliner.lastfm;
}

export function resolveAllHeadlinerLastFm(headliners: Headliner[]): Headliner[] {
  const byId = indexHeadliners(headliners);
  return headliners.map((headliner) => {
    const lastfm = resolveProfile(headliner, byId);
    if (!lastfm) {
      return headliner;
    }
    return { ...headliner, lastfm };
  });
}
