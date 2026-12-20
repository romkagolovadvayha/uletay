import type { Headliner } from '../src/types';

export function getHeadlinerGroupPopularity(
  headliner: Headliner,
  _allHeadliners: Headliner[],
): { listeners: number; playcount: number } {
  return {
    listeners: headliner.lastfm?.listeners ?? 0,
    playcount: headliner.lastfm?.playcount ?? 0,
  };
}

export function compareHeadlinerPopularity(a: Headliner, b: Headliner, allHeadliners: Headliner[]): number {
  const aStats = getHeadlinerGroupPopularity(a, allHeadliners);
  const bStats = getHeadlinerGroupPopularity(b, allHeadliners);
  const playcountDiff = bStats.playcount - aStats.playcount;
  if (playcountDiff !== 0) return playcountDiff;

  const listenersDiff = bStats.listeners - aStats.listeners;
  if (listenersDiff !== 0) return listenersDiff;

  return a.name.localeCompare(b.name, 'ru');
}

/** Default ranking: plays descending, then listeners and name for ties. */
export function sortHeadlinersByPopularity(headliners: Headliner[]): Headliner[] {
  return [...headliners].sort((a, b) => compareHeadlinerPopularity(a, b, headliners));
}
