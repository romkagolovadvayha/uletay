import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FavoriteType } from './favoriteKeys';
import { NOTIFICATIONS_ENABLED_KEY, type NotificationPermissionStatus } from './favoriteNotifications';

const LAUNCH_COUNT_KEY = '@uletay_notification_launch_count';
const PROMPT_SHOWN_KEY = '@uletay_notification_prompt_shown';

export type NotificationOptInReason = 'performance' | 'autograph' | 'favorite' | 'second-launch';

type PromptConditions = {
  enabled: boolean;
  busy: boolean;
  permission: NotificationPermissionStatus;
  favoriteType: FavoriteType | null;
  launchPromptReady: boolean;
};

export type NotificationOptInSession = {
  offer: (conditions: PromptConditions) => NotificationOptInReason | null;
};

let offered = false;
export const notificationOfferedThisSession = () => offered;

let sessionPromise: Promise<NotificationOptInSession> | null = null;

// Count cold starts once per JS runtime, including provider remounts/Strict Mode.
// Restoring the app from the background or navigating between screens is not a launch.
export function getNotificationOptInSession(): Promise<NotificationOptInSession> {
  sessionPromise ??= startSession();
  return sessionPromise;
}

async function startSession(): Promise<NotificationOptInSession> {
  const [storedLaunchCount, shown, preference] = await Promise.all([
    AsyncStorage.getItem(LAUNCH_COUNT_KEY),
    AsyncStorage.getItem(PROMPT_SHOWN_KEY),
    AsyncStorage.getItem(NOTIFICATIONS_ENABLED_KEY),
  ]);
  const previous = Number(storedLaunchCount ?? 0);
  const launchCount = Number.isSafeInteger(previous) && previous >= 0 ? Math.min(previous + 1, 2) : 1;
  await AsyncStorage.setItem(LAUNCH_COUNT_KEY, String(launchCount));
  // An existing preference includes an explicit opt-out in Settings.
  let handled = shown === '1' || preference !== null;

  return {
    offer({ enabled, busy, permission, favoriteType, launchPromptReady }) {
      if (enabled) handled = true;
      if (handled || busy || (permission !== 'undetermined' && permission !== 'granted')) return null;

      const reason = favoriteType
        ? favoriteType === 'performance' || favoriteType === 'autograph' ? favoriteType : 'favorite'
        : launchCount >= 2 && launchPromptReady ? 'second-launch' : null;
      if (!reason) return null;

      handled = true;
      offered = true;
      // Remember the offer itself, so Later, a swipe and an OS denial don't nag again.
      void AsyncStorage.setItem(PROMPT_SHOWN_KEY, '1').catch(() => undefined);
      return reason;
    },
  };
}
