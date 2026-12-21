import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { requestStoreReview } from './appStore.native';
import { canRequestReview, recordUsage } from './appUpdates';
import { notificationOfferedThisSession } from './notification-opt-in';

const usageKey = '@uletay_review_usage_v1';
// Never scope this flag to an app version, a date, an account, or a particular store.
const handledKey = '@uletay_review_handled_v1';
let handled = false;
let queue = Promise.resolve();
let installDate: Promise<number> | undefined;

// Store APIs never disclose a rating or whether their sheet was dismissed.
// Reserve the single attempt before invoking the SDK. Failed writes must not prompt.
export async function markReviewHandled(): Promise<boolean> {
  if (handled) return false;
  handled = true;
  try {
    await AsyncStorage.setItem(handledKey, '1');
    return true;
  } catch {
    return false;
  }
}

export function recordAppVisit(allowReview?: () => boolean) {
  queue = queue.then(async () => {
    if (handled || await AsyncStorage.getItem(handledKey) === '1') {
      handled = true;
      return;
    }
    installDate ??= Application.getInstallationTimeAsync().then(date => date.getTime()).catch(() => 0);
    const [stored, installedAt] = await Promise.all([AsyncStorage.getItem(usageKey), installDate]);
    const now = Date.now();
    const usage = recordUsage(stored, installedAt, now);
    if (usage.handled) {
      await markReviewHandled();
      return;
    }
    const next = JSON.stringify(usage);
    if (next !== stored) await AsyncStorage.setItem(usageKey, next);
    if (!allowReview || !canRequestReview(usage, now) || notificationOfferedThisSession() || !allowReview()) return;
    if (await markReviewHandled() && allowReview() && !notificationOfferedThisSession()) await requestStoreReview();
  }).catch(() => undefined);
  return queue;
}
