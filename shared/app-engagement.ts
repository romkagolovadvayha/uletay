/** Public store policies are deliberately separate from the festival data contract. */
export const APP_STORE_IDS = ['play', 'rustore', 'ios'] as const;
export type AppStore = (typeof APP_STORE_IDS)[number];
export const FEEDBACK_MAX_LENGTH = 1000;
export const UPDATE_MESSAGE_MAX_LENGTH = 400;

export interface UpdatePolicy {
  latestVersion: string | null;
  minimumVersion: string | null;
  latestBuild?: number | null;
  message: string;
}

export interface AppFeedbackInput {
  rating: number;
  comment: string;
  version: string;
  store: AppStore;
  requestId: string;
}

export function isAppStore(value: unknown): value is AppStore {
  return typeof value === 'string' && APP_STORE_IDS.some(id => id === value);
}

export function isAppVersion(value: unknown): value is string {
  return typeof value === 'string' && /^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/.test(value);
}

export function compareAppVersions(a: string, b: string) {
  if (!isAppVersion(a) || !isAppVersion(b)) throw new Error('Invalid app version');
  const left = a.split('.').map(Number), right = b.split('.').map(Number);
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

const invalidText = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
export function parseUpdatePolicy(raw: unknown): UpdatePolicy | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { latestVersion, minimumVersion, latestBuild = null, message } = raw as Record<string, unknown>;
  if (latestVersion !== null && !isAppVersion(latestVersion)) return null;
  if (minimumVersion !== null && (!isAppVersion(minimumVersion) || !latestVersion
    || compareAppVersions(minimumVersion, latestVersion) > 0)) return null;
  if (latestBuild !== null && (!latestVersion || typeof latestBuild !== 'number' || !Number.isInteger(latestBuild)
    || latestBuild < 1 || latestBuild > 2_100_000_000)) return null;
  if (typeof message !== 'string' || message.length > UPDATE_MESSAGE_MAX_LENGTH || invalidText.test(message)) return null;
  return { latestVersion, minimumVersion, latestBuild, message: message.trim() };
}

export function parseAppFeedback(raw: unknown): AppFeedbackInput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { rating, comment, version, store, requestId } = raw as Record<string, unknown>;
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  if (typeof comment !== 'string' || !comment.trim() || comment.length > FEEDBACK_MAX_LENGTH || invalidText.test(comment)) return null;
  if (!isAppStore(store) || !isAppVersion(version) || typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,64}$/.test(requestId)) return null;
  return { rating, comment: comment.trim().replace(/\r\n?/g, '\n'), version, store, requestId };
}
