import './load-env';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { getDbConfig } from './load-db-env.mjs';
import { saveContentSnapshot } from './save-content-snapshot.mjs';
import { validateAppData } from '../../shared/app-data-validation';
import { mergeYandexMusicStats, type YandexMusicSnapshot } from '../../shared/yandex-music-refresh';
import type { AppData } from '../src/types';

type Mapping = { headlinerId: string; artistId: string; artistName: string };
const apply = process.argv.includes('--apply-production');
const fromSnapshot = process.argv.includes('--from-snapshot');
const dataDirectory = path.resolve(__dirname, '../data');

async function collect(data: AppData): Promise<YandexMusicSnapshot> {
  const mappings: Mapping[] = JSON.parse(await readFile(path.join(dataDirectory, 'yandex-artist-ids.json'), 'utf8'));
  const announced = data.headliners.filter(a => a.years.includes(data.festival.year));
  for (const artist of announced) if (!mappings.some(m => m.headlinerId === artist.id)) throw Error(`Verify Yandex artist ID before syncing: ${artist.name}`);
  const snapshot: YandexMusicSnapshot = { festivalYear: data.festival.year, artists: {} };
  for (const artist of announced) {
    const mapping = mappings.find(m => m.headlinerId === artist.id)!;
    if (!/^\d+$/.test(mapping.artistId)) throw Error('Invalid verified artist ID');
    let result;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(`https://api.music.yandex.net/artists/${mapping.artistId}/brief-info`, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw Error(`Yandex HTTP ${response.status}`);
        const payload = await response.json();
        if (payload.error || String(payload.result?.artist?.id) !== mapping.artistId || payload.result.artist.name !== mapping.artistName) throw Error(`Yandex identity changed for ${artist.name}`);
        result = payload.result;
        break;
      } catch (error) { if (attempt === 2) throw error; await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1))); }
    }
    snapshot.artists[artist.id] = { source: 'yandex-music', artistId: mapping.artistId, monthlyListeners: result.stats?.lastMonthListeners, likes: result.artist.likesCount, updatedAt: new Date().toISOString() };
    await new Promise(resolve => setTimeout(resolve, 180));
  }
  return snapshot;
}

async function main() {
  if (apply && process.env.NODE_ENV !== 'production') throw Error('Explicit production environment is required');
  const db = await mysql.createConnection(getDbConfig());
  try {
    const [initial] = await db.query<RowDataPacket[]>('SELECT content FROM app_content WHERE id=1');
    const data = JSON.parse(initial[0].content) as AppData;
    const snapshot: YandexMusicSnapshot = fromSnapshot ? JSON.parse(await readFile(path.join(dataDirectory, 'yandex-artist-stats.json'), 'utf8')) : await collect(data);
    if (fromSnapshot && snapshot.festivalYear !== data.festival.year) {
      console.log(JSON.stringify({ skipped: 'A different festival is active', festivalYear: data.festival.year }));
      return;
    }
    await db.beginTransaction();
    const [rows] = await db.query<RowDataPacket[]>('SELECT content FROM app_content WHERE id=1 FOR UPDATE');
    const current = JSON.parse(rows[0].content) as AppData;
    const next = mergeYandexMusicStats(current, snapshot);
    if (!validateAppData(next)) throw Error('Yandex music snapshot failed validation');
    const updated = next.headliners.filter((a, i) => JSON.stringify(a.musicStats) !== JSON.stringify(current.headliners[i].musicStats));
    if (apply && updated.length) {
      const directory = path.resolve(__dirname, '../../backups/music');
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(path.join(directory, `before-yandex-${Date.now()}.json`), rows[0].content, { mode: 0o600, flag: 'wx' });
      await saveContentSnapshot(db, rows[0].content, next);
      await db.commit();
    } else await db.rollback();
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', festivalYear: current.festival.year, announcedArtists: current.headliners.filter(a => a.years.includes(current.festival.year)).length, verifiedProfiles: Object.keys(snapshot.artists).length, updatedRecords: updated.length, lastfmPreserved: true, genresPreserved: true }));
  } catch (error) { await db.rollback(); throw error; } finally { await db.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
