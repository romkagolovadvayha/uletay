import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { getInstalledVersion, requestStoreReview } from './appStore.native';
import { canRequestReview, recordUsage } from './appUpdates';
import { notificationOfferedThisSession } from './notification-opt-in';

const usageKey = '@uletay_review_usage_v1';
let queue = Promise.resolve();
let installDate: Promise<number> | undefined;

// Serialize foreground events and review attempts. These counters never leave the device.
export function recordAppVisit(allowReview?: () => boolean) {
  queue = queue.then(async () => {
    installDate ??= Application.getInstallationTimeAsync().then(date => date.getTime()).catch(() => 0);
    const [stored, installedAt] = await Promise.all([AsyncStorage.getItem(usageKey), installDate]);
    const now = Date.now();
    const usage = recordUsage(stored, installedAt, now);
    const version = getInstalledVersion();
    const request = allowReview && canRequestReview(usage, version, now)
      && !notificationOfferedThisSession() && allowReview();
    if (request) {
      usage.attempt = now;
      usage.attemptedVersion = version;
    }
    const next = JSON.stringify(usage);
    if (next !== stored) await AsyncStorage.setItem(usageKey, next);
    if (request && allowReview() && !notificationOfferedThisSession()) await requestStoreReview();
  }).catch(() => undefined);
  return queue;
}
