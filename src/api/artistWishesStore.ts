import { trackWebEvent } from '../utils/webAnalytics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from './apiFetch';
import type { WishFeed, WishVoteResult } from '../../shared/artist-wishes';

export type WishSession = { user: { id: number; name?: string } | null; csrf?: string; bearer?: string | null; loginAvailable?: boolean };
export type WishesSnapshot = { feed: WishFeed | null; mine: ReadonlySet<string>; pending: ReadonlySet<string>; session: WishSession | null; error: string | null; authRequired: boolean };
type Mutation = { desired: boolean; running: boolean };
type RecordState = {
  feed: WishFeed | null; mine: Set<string>; changes: Map<string, Mutation>; version: number;
  fetchedAt: number; mineAt: number; mineLoaded: boolean; hydrated: boolean;
  refreshing: Promise<void> | null; hydration: Promise<void> | null; mineRefreshing: Promise<void> | null; mineEpoch: number;
  error: string | null; authRequired: boolean; snapshot: WishesSnapshot;
};
type Dependencies = { request?: typeof apiFetch; storage?: Pick<typeof AsyncStorage, 'getItem' | 'setItem'>; now?: () => number; readSync?: (key: string) => string | null };
export const WISHES_CACHE_KEY = '@uletay_artist_wishes_v1:';
const FRESH_MS = 30_000;

function validFeed(value: unknown, year: number): value is WishFeed {
  const feed = value as WishFeed | null;
  return !!feed && feed.year === year && typeof feed.updatedAt === 'string' && Array.isArray(feed.sources) && Array.isArray(feed.artists) && feed.artists.length <= 5000 &&
    feed.artists.every(artist => typeof artist.id === 'string' && typeof artist.name === 'string' && typeof artist.imageUrl === 'string' &&
      [artist.votes, artist.communityRequests, artist.support].every(count => Number.isSafeInteger(count) && count >= 0));
}
function cachedFeed(raw: string | null, year: number): { feed: WishFeed; fetchedAt: number } | null {
  try { const value = JSON.parse(raw || 'null'); return Number.isFinite(value?.fetchedAt) && validFeed(value?.feed, year) ? value : null; }
  catch { return null; }
}
async function read<T>(response: Response): Promise<T> {
  const value = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(value?.error || 'Не удалось сохранить голос. Попробуйте ещё раз.'), { status: response.status });
  return value as T;
}
function message(error: unknown): string {
  return error instanceof TypeError || (error as Error)?.name === 'AbortError'
    ? 'Не удалось связаться с сервером. Проверьте интернет и попробуйте ещё раз.'
    : error instanceof Error ? error.message : 'Не удалось обновить голосование. Попробуйте ещё раз.';
}

/** Public snapshots persist; personal votes and pending changes live only in the current session. */
export function createArtistWishesStore({ request = apiFetch, storage = AsyncStorage, now = Date.now, readSync }: Dependencies = {}) {
  const records = new Map<number, RecordState>(), listeners = new Set<() => void>();
  let session: WishSession | null = null, epoch = 0, credentialsVersion = 0, writes = Promise.resolve();
  const headers = (account: WishSession | null) => ({ Accept: 'application/json', 'Content-Type': 'application/json',
    ...(account?.bearer ? { Authorization: `Bearer ${account.bearer}` } : {}), ...(account?.csrf ? { 'X-Chat-CSRF': account.csrf } : {}) });

  function publish(record: RecordState, notify = true) {
    const mine = new Set(record.mine);
    for (const [id, change] of record.changes) { if (change.desired) mine.add(id); else mine.delete(id); }
    const feed = record.feed && record.changes.size ? { ...record.feed, artists: record.feed.artists.map(artist => {
      const change = record.changes.get(artist.id);
      if (!change) return artist;
      const delta = Number(change.desired) - Number(record.mine.has(artist.id));
      return { ...artist, votes: Math.max(0, artist.votes + delta), support: Math.max(0, artist.support + delta) };
    }) } : record.feed;
    record.snapshot = { feed, mine, pending: new Set(record.changes.keys()), session, error: record.error, authRequired: record.authRequired };
    if (notify) listeners.forEach(listener => listener());
  }
  function recordFor(year: number) {
    let record = records.get(year);
    if (!record) {
      let cached = null;
      try { cached = cachedFeed(readSync?.(WISHES_CACHE_KEY + year) ?? null, year); } catch { /* Storage may be unavailable. */ }
      record = { feed: cached?.feed ?? null, mine: new Set(), changes: new Map(), version: 0,
        fetchedAt: cached?.fetchedAt ?? 0, mineAt: 0, mineLoaded: false, hydrated: !!cached, refreshing: null, hydration: null, mineRefreshing: null, mineEpoch: -1,
        error: null, authRequired: false, snapshot: null as unknown as WishesSnapshot };
      records.set(year, record); publish(record, false);
    }
    return record;
  }
  function persist(year: number, record: RecordState) {
    // Persist only confirmed public totals; never serialize personal votes or optimistic increments.
    const data = JSON.stringify({ feed: record.feed, fetchedAt: record.fetchedAt });
    writes = writes.catch(() => undefined).then(() => storage.setItem(WISHES_CACHE_KEY + year, data)).catch(() => undefined);
  }
  function hydrate(year: number, record: RecordState) {
    if (record.hydrated) return Promise.resolve();
    if (record.hydration) return record.hydration;
    record.hydration = storage.getItem(WISHES_CACHE_KEY + year).then(raw => {
      const cached = cachedFeed(raw, year);
      if (cached && !record.feed) { record.feed = cached.feed; record.fetchedAt = cached.fetchedAt; publish(record); }
    }).catch(() => undefined).finally(() => { record.hydrated = true; record.hydration = null; });
    return record.hydration;
  }
  function refreshMine(year: number, record: RecordState, force: boolean): Promise<void> {
    const account = session, accountEpoch = epoch, accountCredentials = credentialsVersion, version = record.version;
    if (!account?.user || (!force && record.mineLoaded && now() - record.mineAt < FRESH_MS)) return Promise.resolve();
    if (record.mineRefreshing && record.mineEpoch === accountCredentials) return record.mineRefreshing;
    record.mineEpoch = accountCredentials;
    const job = request(`/wishes/mine?year=${year}`, { credentials: 'include', headers: headers(account) }).then(read<{ artistIds: string[] }>).then(value => {
      if (epoch !== accountEpoch || credentialsVersion !== accountCredentials || record.version !== version || record.changes.size) return;
      if (!Array.isArray(value?.artistIds) || !value.artistIds.every(id => typeof id === 'string')) throw new Error('Не удалось прочитать ваши голоса.');
      record.mine = new Set(value.artistIds); record.mineLoaded = true; record.mineAt = now(); record.authRequired = false; publish(record);
    }).catch(error => {
      if (epoch !== accountEpoch || credentialsVersion !== accountCredentials || record.version !== version) return;
      if ([401, 403].includes((error as { status?: number }).status || 0)) { record.authRequired = true; publish(record); }
    }).finally(() => { if (record.mineRefreshing === job) record.mineRefreshing = null; });
    record.mineRefreshing = job;
    return job;
  }
  function refresh(year: number, force = false): Promise<void> {
    const record = recordFor(year), mine = refreshMine(year, record, force);
    if (record.refreshing) return Promise.all([record.refreshing, mine]).then(() => undefined);
    // Disk hydration races the network so neither delays the other.
    const hydration = hydrate(year, record);
    const version = record.version;
    const needsFeed = force || !record.feed || now() - record.fetchedAt >= FRESH_MS;
    const jobs: Promise<unknown>[] = [hydration, mine];
    if (needsFeed) jobs.push(request(`/wishes?year=${year}`, { headers: { Accept: 'application/json' } }).then(read<WishFeed>).then(feed => {
      if (!validFeed(feed, year)) throw new Error('Не удалось прочитать список артистов. Попробуйте ещё раз.');
      if (record.version !== version || record.changes.size) return;
      record.feed = feed; record.fetchedAt = now(); record.error = null; persist(year, record); publish(record);
    }).catch(error => { if (!record.feed && record.version === version) { record.error = message(error); publish(record); } }));
    record.refreshing = Promise.all(jobs).then(() => undefined).finally(() => { record.refreshing = null; });
    return record.refreshing;
  }

  async function flush(year: number, id: string, record: RecordState, change: Mutation) {
    const accountEpoch = epoch;
    change.running = true;
    while (epoch === accountEpoch && record.changes.get(id) === change) {
      if (change.desired === record.mine.has(id)) { record.changes.delete(id); publish(record); return; }
      const voted = change.desired, account = session;
      try {
        const value = await request('/wishes/vote', { method: 'POST', replaySafe: true, credentials: 'include', headers: headers(account), body: JSON.stringify({ artistId: id, voted, year }) }).then(read<WishVoteResult>);
        if (epoch !== accountEpoch || record.changes.get(id) !== change) return;
        if (value.artistId !== id || value.voted !== voted || ![value.votes, value.communityRequests, value.support].every(count => Number.isSafeInteger(count) && count >= 0)) throw new Error('Не удалось подтвердить голос. Попробуйте ещё раз.');
        if (value.voted) {
          record.mine.add(id);
          trackWebEvent('vote_success', { year });
        } else record.mine.delete(id);
        if (record.feed) record.feed = { ...record.feed, artists: record.feed.artists.map(artist => artist.id === id ? { ...artist, votes: value.votes, communityRequests: value.communityRequests, support: value.support } : artist) };
        record.version++; persist(year, record);
        if (change.desired === value.voted) record.changes.delete(id);
        publish(record);
      } catch (error) {
        if (epoch !== accountEpoch || record.changes.get(id) !== change) return;
        if ([401, 403].includes((error as { status?: number }).status || 0) && (account?.bearer !== session?.bearer || account?.csrf !== session?.csrf)) continue;
        record.changes.delete(id); record.version++; record.error = message(error);
        record.authRequired = [401, 403].includes((error as { status?: number }).status || 0);
        publish(record); return;
      }
    }
  }
  function toggle(year: number, id: string): boolean | null {
    const record = recordFor(year);
    if (!session?.user || !record.feed?.artists.some(artist => artist.id === id)) return null;
    const desired = !record.snapshot.mine.has(id);
    let change = record.changes.get(id);
    if (!change) { change = { desired, running: false }; record.changes.set(id, change); }
    else change.desired = desired;
    record.version++; record.error = null; record.authRequired = false; publish(record);
    if (!change.running) void flush(year, id, record, change);
    return desired;
  }
  function setSession(value: WishSession | null) {
    const changedUser = (session?.user?.id ?? null) !== (value?.user?.id ?? null);
    const changedCredentials = session?.bearer !== value?.bearer || session?.csrf !== value?.csrf;
    if (!changedUser && !changedCredentials && session?.loginAvailable === value?.loginAvailable) return;
    session = value;
    if (changedUser || changedCredentials) credentialsVersion++;
    if (changedUser) epoch++;
    for (const [year, record] of records) {
      if (changedUser) { record.mine = new Set(); if (record.changes.size) record.version++; record.changes.clear(); record.mineLoaded = false; record.mineAt = 0; record.error = null; }
      record.authRequired = false; publish(record);
      if (value?.user) {
        void refresh(year);
      }
    }
  }
  return { subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: (year: number) => recordFor(year).snapshot, refresh, toggle, setSession };
}

export const artistWishesStore = createArtistWishesStore({ readSync: key => typeof localStorage === 'undefined' ? null : localStorage.getItem(key) });
