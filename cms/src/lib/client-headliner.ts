import type { Headliner } from '@/types';
import { toClientLastFmProfile } from './lastfm-tracks';
import { getYandexLegacyCounters } from '../../../shared/artist-music-stats';

/** Keep the released API contract and UI intact; provenance stays inside the CMS. */
export function toClientHeadliner(headliner: Headliner): Headliner {
  const { musicStats, ...client } = headliner;
  const profile = headliner.lastfm ? toClientLastFmProfile(headliner.lastfm) : undefined;
  if (!musicStats) return { ...client, lastfm: profile };
  return { ...client, lastfm: {
    ...(profile ?? { name: headliner.name, tags: [], similarArtists: [], topTracks: [], updatedAt: musicStats.updatedAt }),
    ...getYandexLegacyCounters(musicStats),
  } };
}
