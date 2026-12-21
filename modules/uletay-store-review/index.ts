import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { AppState, Platform } from 'react-native';

type ReviewModule = { requestReview(): Promise<boolean> };

/** RuStore reports flow completion only. The user's rating and submission stay private. */
export async function requestRuStoreReview(): Promise<boolean> {
  if (Platform.OS !== 'android' || AppState.currentState !== 'active') return false;
  const projectId = Constants.expoConfig?.extra?.rustorePushProjectId;
  if (typeof projectId !== 'string' || !projectId.trim()) return false;

  try {
    const native = requireOptionalNativeModule<ReviewModule>('UletayStoreReview');
    return (await native?.requestReview()) === true;
  } catch {
    return false;
  }
}
