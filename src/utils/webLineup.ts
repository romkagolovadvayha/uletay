import type { AppData, Headliner } from '../types';
import { validateAppData } from '../../shared/app-data-validation';

type Preview = { festival: AppData['festival']; year: number | null; headliners: Headliner[] };

/** A small, read-only preview. Never persist it, send its revision to the API
 * or use it as the complete catalog after a successful refresh. */
export function applyWebLineup(base: AppData, page: Document | undefined): AppData {
  if (!page || (typeof navigator !== 'undefined' && navigator.onLine === false && base.revision)) return base;
  try {
    const revision = page.querySelector('meta[name="uletay-revision"]')?.getAttribute('content');
    if (revision && revision === base.revision) return base;
    const raw = page.getElementById('festival-lineup-data')?.textContent;
    if (!raw) return base;
    const { year, headliners, festival } = JSON.parse(raw) as Preview;
    const artists = headliners.map(artist => ({
      ...artist,
      // Linked aliases outside this document are resolved by the complete catalog.
      linkedHeadlinerIds: undefined,
      lastfm: artist.lastfm ? { ...artist.lastfm, tags: [], similarArtists: [], topTracks: [] } : undefined,
    }));
    if (!validateAppData({ festival, headliners: artists, stages: [], schedule: [], autographs: [], foodcourt: [], rules: [] })) return base;
    if (year === null ? artists.length !== 1 : !Number.isInteger(year) || !artists.every(row => row.years.includes(year))) return base;

    // Preserve the offline archive, but remove superseded announcements for
    // this edition. An artist detail document never replaces the whole year.
    const ids = new Set(artists.map(row => row.id));
    const archive = base.headliners.filter(row => !ids.has(row.id)).map(row =>
      year !== null && row.years.includes(year) ? { ...row, years: row.years.filter(value => value !== year) } : row);
    return { ...base, revision: undefined, festival, headliners: [...artists, ...archive] };
  } catch {
    // A malformed or older page cannot poison the offline snapshot.
    return base;
  }
}
