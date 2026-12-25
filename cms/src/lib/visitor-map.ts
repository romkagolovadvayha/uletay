import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { AppData } from '@/types';

// Two different map exports shipped under the same version. Only replace the
// exact original collections. An edited zone, a closed gate or even a deleted
// feature makes the CMS authoritative. Never replace the festival settings.
const OLD_PLAN = 'c699cdacf12dcc857c88fb43f00368c78a77b4935d5315d009f30fb513966c4a';

export function resolveVisitorMap(data: AppData): AppData {
  if (data.mapDataVersion !== '2026-plan-v4-3d-visitor-map' || data.festival?.year !== 2027 ||
      data.mapPaths?.features?.length !== 54) return data;
  const json = JSON.stringify([data.mapZones, data.mapPaths, data.mapPois]);
  if (createHash('sha256').update(json).digest('hex') !== OLD_PLAN) return data;

  // Parse the original JSON only on a catalog cache miss. Bundling the seed as
  // a JS module rounds some coordinates in Next's development compiler.
  try {
    const seed: AppData = JSON.parse(readFileSync(path.join(process.cwd(), 'seed', 'content.json'), 'utf8'));
    if (seed.mapDataVersion !== data.mapDataVersion || seed.festival?.year !== data.festival.year) return data;
    const { mapZones, mapPaths, mapPois } = seed;
    if (!mapZones || !mapPaths || !mapPois) return data;
    return { ...data, mapZones, mapPaths, mapPois };
  } catch {
    // An older standalone installation can lack a seed. Keep its valid catalog.
    return data;
  }
}
