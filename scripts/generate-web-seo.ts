import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AppData,
  AutographSession,
  FoodCourtVendor,
  Headliner,
  SchedulePerformance,
  Stage,
} from '../src/types';
import { createDocumentCatalog } from './document-renderer';
import { createHash } from 'node:crypto';
import { validateAppData } from '../shared/app-data-validation';
import { publicArtists, publicFestival, publicRules } from '../shared/public-facts';

type SeedData = Partial<AppData> & {
  festival: AppData['festival'];
  stages: Stage[];
  schedule: SchedulePerformance[];
  autographs: AutographSession[];
  foodcourt: FoodCourtVendor[];
};

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, '..');
const distDir = path.resolve(projectRoot, process.env.DIST_DIR ?? 'dist');
const seedPath = path.join(projectRoot, 'cms', 'seed', 'content.json');
const indexPath = path.join(distDir, 'index.html');

async function fallbackHeadliners(): Promise<Headliner[]> {
  const [{ buildHistoricalHeadliners, buildHeadlinerId, canonicalHeadlinerName }, { headliners2026 }] =
    await Promise.all([
      import('../cms/scripts/headliners-patch-utils.mjs'),
      import('../cms/scripts/headliners-2026-data.mjs'),
    ]);

  const byId = new Map<string, Headliner>(
    (buildHistoricalHeadliners() as Headliner[]).map((item) => [item.id, item]),
  );

  for (const rawName of headliners2026 as string[]) {
    const name = canonicalHeadlinerName(rawName) as string;
    const id = buildHeadlinerId(name) as string;
    const existing = byId.get(id);
    byId.set(id, {
      id,
      name,
      description: existing?.description || name,
      imageTint: existing?.imageTint || '#1A1A1A',
      years: [...new Set([...(existing?.years ?? []), 2026])].sort((a, b) => b - a),
      ...(existing?.imageUrl ? { imageUrl: existing.imageUrl } : {}),
      ...(existing?.lastfm ? { lastfm: existing.lastfm } : {}),
    });
  }

  return [...byId.values()];
}

async function loadBuildData(): Promise<AppData> {
  if (process.env.SEO_DATA_FILE) return JSON.parse(readFileSync(process.env.SEO_DATA_FILE, 'utf8')) as AppData;
  const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as SeedData;
  const seedHeadliners = Array.isArray(seed.headliners) ? seed.headliners : [];
  const headliners = seedHeadliners.length ? seedHeadliners : await fallbackHeadliners();
  let data = { ...seed, headliners } as AppData;

  const apiBase = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  const requireLiveData = process.env.SEO_REQUIRE_LIVE_DATA === '1'
    || (apiBase === 'https://uletayapp.ru/api' && process.env.SEO_FETCH_LIVE_DATA !== '0');
  if (requireLiveData && (!apiBase || process.env.SEO_FETCH_LIVE_DATA === '0')) {
    throw new Error('Production SEO build requires a live API URL');
  }
  if (!apiBase || process.env.SEO_FETCH_LIVE_DATA === '0') {
    return data;
  }

  try {
    const response = await fetch(`${apiBase}/data`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const live = await response.json();
    if (!validateAppData(live)) throw new Error('Invalid public catalog returned by API');
    data = live;
    console.log(`generate-web-seo: using live content from ${apiBase}/data`);
  } catch (error) {
    if (requireLiveData) {
      throw error;
    }
    console.warn(
      `generate-web-seo: live content unavailable (${error instanceof Error ? error.message : error}); using repository data`,
    );
  }

  // Do not reinsert deleted artists from migration fixtures.
  return data;
}


async function main() {
  const shell = process.env.SEO_TEMPLATE_PATH || indexPath;
  const template = readFileSync(shell, 'utf8');
  if (template.includes('id="seo-fallback"') || !/<(div|main)\s+id=["']root["']\s*><\/\1>/i.test(template)) {
    throw new Error('Expected an empty Expo root in the clean web template');
  }
  const source = await loadBuildData();
  if (!validateAppData(source)) throw new Error('Invalid build snapshot');
  const data = {
    ...source, festival: publicFestival(source.festival), rules: publicRules(source.rules, source.festival.year),
    headliners: publicArtists(source.headliners),
  };
  // During an upgrade the build may still read the old API. Do not use its
  // revision for an altered offline snapshot or get a misleading 304.
  if (JSON.stringify(data) !== JSON.stringify(source)) delete data.revision;
  const state = process.env.SEO_STATE_FILE;
  type Dates = Record<string, { hash: string; date?: string }>;
  const before: Dates = state && existsSync(state) ? JSON.parse(readFileSync(state, 'utf8')) : {};
  const next: Dates = {};
  const catalog = createDocumentCatalog(data, template, state ? (path, content) => {
    const hash = createHash('sha256').update(content).digest('hex');
    const old = before[path];
    // Never invent a lastmod for previously unobserved pages.
    const date = old && old.hash !== hash ? new Date().toISOString() : old?.date;
    next[path] = { hash, date };
    return date;
  } : undefined);
  mkdirSync(distDir, { recursive: true });
  writeFileSync(path.join(distDir, '.seo-template.html'), template, 'utf8');
  mkdirSync(path.join(distDir, 'api'), { recursive: true });
  writeFileSync(path.join(distDir, 'api', 'data'), JSON.stringify(data), 'utf8');
  for (const route of catalog.paths) {
    const file = /\.(?:xml|txt|json|md)$/.test(route) ? route.slice(1) : path.join(route.slice(1), 'index.html');
    const output = path.resolve(distDir, file);
    if (!output.startsWith(distDir + path.sep)) throw new Error('Invalid SEO output path');
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, catalog.render(route)!, 'utf8');
  }
  if (state) writeFileSync(state, JSON.stringify(next), 'utf8');
  console.log(`generate-web-seo: wrote ${catalog.paths.length} public documents`);
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
