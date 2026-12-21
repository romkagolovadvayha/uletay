import { compareAppVersions, type AppStore, type UpdatePolicy } from '../../shared/app-engagement';

export type Installation = { store: AppStore; version: string; build: number };
export type Update = { id: string; version: string; message: string; required: boolean };
export type CheckResult = 'available' | 'current' | 'error';
const DAY = 86_400_000;

export function resolveStore(installer: string | null, channel?: string) {
  if (installer === 'com.android.vending') return 'play';
  if (installer === 'ru.vk.store') return 'rustore';
  return channel === 'rustore' || channel === 'play' ? channel : null;
}

export function findUpdate(current: Installation, policy: UpdatePolicy): Update | null {
  const { latestVersion, latestBuild, minimumVersion, message } = policy;
  if (!latestVersion) return null;
  const diff = compareAppVersions(latestVersion, current.version);
  if (diff < 0 || (diff === 0 && !latestBuild)) return null;
  // Android requires an increasing code. iOS can reset it with a new marketing version.
  if (latestBuild && latestBuild <= current.build && (current.store !== 'ios' || diff === 0)) return null;
  return {
    id: [current.store, latestVersion, latestBuild ?? ''].join('_'),
    version: latestVersion, message,
    required: !!minimumVersion && compareAppVersions(current.version, minimumVersion) < 0,
  };
}

export function shouldShowUpdate(update: Update, manual: boolean, later: string | null, now: number) {
  if (manual || update.required || !later) return true;
  const [id, time] = later.split(':');
  const elapsed = now - Number(time);
  return id !== update.id || !(elapsed >= 0 && elapsed < DAY);
}

export function nextCheckDelay(success: boolean) {
  return (success ? 30 : 1) * 60_000;
}

type Usage = { first: number; lastDay: string; days: number; attempt: number; attemptedVersion: string };

export function recordUsage(previous: string | null, installedAt: number, now: number): Usage {
  let saved: Partial<Usage> | null = null;
  try { saved = JSON.parse(previous || 'null'); } catch { /* Restore a fresh counter. */ }
  const date = new Date(now);
  const lastDay = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  const start = installedAt || saved?.first || now;
  const count = Number.isInteger(saved?.days) && Number(saved?.days) > 0 ? Number(saved?.days) : 0;
  return {
    first: Number.isFinite(start) && start > 0 && start <= now ? start : now,
    lastDay, days: Math.min(5, count && saved?.lastDay === lastDay ? count : count + 1),
    attempt: typeof saved?.attempt === 'number' ? saved.attempt : 0,
    attemptedVersion: typeof saved?.attemptedVersion === 'string' ? saved.attemptedVersion : '',
  };
}

export function canRequestReview(usage: Usage, version: string, now: number) {
  return usage.days >= 5 && now - usage.first >= 7 * DAY && usage.attemptedVersion !== version
    && (!usage.attempt || now - usage.attempt >= 180 * DAY);
}
