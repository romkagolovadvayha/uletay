import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { createHash } from 'node:crypto';
import { validateAppData } from '../../../shared/app-data-validation';
import { publicArtists, publicFestival, publicRules } from '../../../shared/public-facts';
import type { AppData, MapPathsGeoJson, MapPoisGeoJson, MapZonesGeoJson } from '@/types';
import { getPool } from './db';
import { resolveAllHeadlinerLastFm } from './headliner-lastfm-resolve';
import { syncAppHeadliners } from './headliners';
import { toClientHeadliner } from './client-headliner';
import { resolveVisitorMap } from './visitor-map';

export { validateAppData, validateVenueObjects } from '../../../shared/app-data-validation';

const EMPTY_ZONES: MapZonesGeoJson = { type: 'FeatureCollection', features: [] };
const EMPTY_PATHS: MapPathsGeoJson = { type: 'FeatureCollection', features: [] };
const EMPTY_POIS: MapPoisGeoJson = { type: 'FeatureCollection', features: [] };

type AppDataCache = {
  raw: AppData;
  client: AppData;
  response: Readonly<{ revision: string; json: string }>;
  updatedAt: string;
  directory: ReturnType<typeof clientDirectory>;
};

let appDataCache: AppDataCache | null = null;
let reading: Promise<AppDataCache> | null = null;

function normalizeFeatureCollection<T extends MapZonesGeoJson | MapPathsGeoJson | MapPoisGeoJson>(
  value: unknown,
  fallback: T,
): T {
  if (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: string }).type === 'FeatureCollection' &&
    Array.isArray((value as { features?: unknown }).features)
  ) {
    return value as T;
  }
  return fallback;
}

function normalizeStoredAppData(content: AppData): AppData {
  return syncAppHeadliners({
    ...content,
    schedule: Array.isArray(content.schedule) ? content.schedule : [],
    autographs: Array.isArray(content.autographs) ? content.autographs : [],
    foodcourt: Array.isArray(content.foodcourt) ? content.foodcourt.map((vendor) => ({ ...vendor, imageTint: vendor.imageTint ?? '#3A3018' })) : [],
    headliners: Array.isArray(content.headliners) ? content.headliners : [],
    rules: Array.isArray(content.rules) ? content.rules : [],
    stages: Array.isArray(content.stages) ? content.stages : [],
    mapZones: normalizeFeatureCollection(content.mapZones, EMPTY_ZONES),
    mapPaths: normalizeFeatureCollection(content.mapPaths, EMPTY_PATHS),
    mapPois: normalizeFeatureCollection(content.mapPois, EMPTY_POIS),
  });
}

function prepareClientAppData(raw: AppData): AppData {
  return {
    ...raw,
    festival: publicFestival(raw.festival),
    rules: publicRules(raw.rules, raw.festival.year),
    headliners: publicArtists(resolveAllHeadlinerLastFm(raw.headliners).map(toClientHeadliner)),
  };
}

/** Voting and food reviews need identities, not the map, schedule or music profiles. */
function clientDirectory(client: AppData) {
  return Object.freeze({
    year: client.festival.year,
    vendorIds: Object.freeze(client.foodcourt.map(item => item.id)),
    artists: Object.freeze(client.headliners.map(({ id, name, years, alternateNames, imageUrl }) =>
      Object.freeze({
        id, name, imageUrl,
        years: Object.freeze([...years]),
        alternateNames: Object.freeze([...(alternateNames ?? [])]),
      }))),
  });
}

async function readCatalog(includeContent: boolean) {
  const pool = getPool();
  const content = includeContent ? 'content, ' : '';
  let row: RowDataPacket | undefined;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${content}content_revision AS revision, UNIX_TIMESTAMP(updated_at) AS updated
       FROM app_content WHERE id = 1 LIMIT 1`,
    );
    row = rows[0];
  } catch (error) {
    // An old schema can still be served during a rolling upgrade or an isolated legacy test.
    if ((error as { code?: string }).code !== 'ER_BAD_FIELD_ERROR') throw error;
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${content}SHA2(content, 256) AS revision FROM app_content WHERE id = 1 LIMIT 1`,
    );
    row = rows[0];
  }
  if (!row) {
    throw new Error('App content not found. Run: npm run db:install --prefix cms');
  }
  return row;
}

async function readAppDataCache(previous: AppDataCache | null): Promise<AppDataCache> {
  if (previous) {
    const header = await readCatalog(false);
    if (previous.raw.revision === header.revision) return previous;
  }
  const row = await readCatalog(true);
  const content = JSON.parse(row.content) as AppData;
  if (!content || typeof content !== 'object') {
    throw new Error('Invalid app content JSON');
  }

  const normalized = normalizeStoredAppData(resolveVisitorMap(content));
  if (!validateAppData(normalized)) throw new Error('Некорректные данные фестиваля в базе');
  const raw = { ...normalized, revision: String(row.revision) };
  const client = prepareClientAppData(structuredClone(raw));
  // Hash the rendered representation together with the source revision. A new
  // serializer must invalidate old clients even when no editor has saved yet.
  const revision = createHash('sha256').update(JSON.stringify(client)).digest('hex');
  client.revision = revision;
  return {
    raw, client,
    directory: clientDirectory(client),
    updatedAt: row.updated == null ? '' : new Date(Number(row.updated) * 1000).toISOString(),
    response: Object.freeze({ revision, json: JSON.stringify(client) }),
  };
}

async function ensureAppDataCache(): Promise<AppDataCache> {
  if (reading) return reading;
  const pending = readAppDataCache(appDataCache);
  reading = pending;
  try {
    const loaded = await pending;
    // An editor may have saved while the SELECT was in flight.
    if (reading === pending) appDataCache = loaded;
    return loaded;
  } finally {
    if (reading === pending) reading = null;
  }
}

export function invalidateAppDataCache(): void {
  appDataCache = null;
  reading = null;
}

export async function getAppData(): Promise<AppData> {
  const cache = await ensureAppDataCache();
  return structuredClone(cache.raw);
}

export async function getClientAppData(): Promise<AppData> {
  const cache = await ensureAppDataCache();
  return structuredClone(cache.client);
}

export async function getAppDataRevision(): Promise<string> {
  return (await ensureAppDataCache()).response.revision;
}

export async function getClientAppResponse() {
  return (await ensureAppDataCache()).response;
}

export async function getClientAppSnapshot() {
  const cache = await ensureAppDataCache();
  return { data: structuredClone(cache.client), updatedAt: cache.updatedAt };
}

export async function getClientDirectory() {
  return (await ensureAppDataCache()).directory;
}

/** Resolve a public GET version to the source version; the write still performs an atomic CAS. */
export async function saveClientAppData(content: AppData): Promise<void> {
  const cache = await ensureAppDataCache();
  if (content.revision !== cache.response.revision && content.revision !== cache.raw.revision) {
    throw new AppDataConflictError();
  }
  const draft = { ...content, revision: cache.raw.revision };
  // A legacy editor may know only the geographic fields. Clearing the 3D
  // layout requires an explicit empty object, just like the map form.
  if (draft.festivalMap && draft.festivalMap.venueObjects === undefined && cache.raw.festivalMap?.venueObjects) {
    draft.festivalMap = { ...draft.festivalMap, venueObjects: cache.raw.festivalMap.venueObjects };
  }
  // A GET → PUT round trip must not promote generated notes to editorial content,
  // or overwrite private profile metadata with the public projection.
  if (JSON.stringify(draft.rules) === JSON.stringify(cache.client.rules)) draft.rules = cache.raw.rules;
  if (draft.festival.ageRating === cache.client.festival.ageRating) {
    draft.festival = { ...draft.festival, ageRating: cache.raw.festival.ageRating };
  }
  const rawById = new Map(cache.raw.headliners.map(artist => [artist.id, artist]));
  const clientById = new Map(cache.client.headliners.map(artist => [artist.id, artist]));
  draft.headliners = draft.headliners.map(artist => {
    const raw = rawById.get(artist.id), projected = clientById.get(artist.id);
    if (!raw || !projected) return artist;
    return {
      ...artist,
      description: artist.description === projected.description ? raw.description : artist.description,
      musicStats: artist.musicStats ?? raw.musicStats,
      lastfm: JSON.stringify(artist.lastfm) === JSON.stringify(projected.lastfm) ? raw.lastfm : artist.lastfm,
    };
  });
  await saveAppData(draft);
  content.revision = draft.revision;
}

export class AppDataConflictError extends Error {
  constructor() { super('Данные уже изменены. Обновите страницу и повторите правку.'); }
}

export class AppDataValidationError extends Error {
  constructor() { super('Некорректные данные: проверьте обязательные поля, даты, ссылки и геометрию карты.'); }
}

export async function saveAppData(content: AppData): Promise<void> {
  if (!validateAppData(content)) throw new AppDataValidationError();
  if (!content.revision) throw new AppDataConflictError();
  const pool = getPool();
  const { revision, ...snapshot } = content;
  const json = JSON.stringify(normalizeStoredAppData(snapshot));
  // A content fingerprint also detects writes by existing maintenance scripts;
  // no schema migration or second-resolution timestamp is involved.
  const [result] = await pool.query<ResultSetHeader>(
    'UPDATE app_content SET content = ?, updated_at = NOW() WHERE id = 1 AND SHA2(content, 256) = ?',
    [json, revision],
  );
  if (result.affectedRows !== 1) {
    invalidateAppDataCache();
    throw new AppDataConflictError();
  }
  content.revision = createHash('sha256').update(json).digest('hex');
  invalidateAppDataCache();
}
