import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import { AppState, Linking, Platform } from 'react-native';
import InstallSource from '../../modules/uletay-install-source';
import { requestRuStoreReview } from '../../modules/uletay-store-review';
import { isAppVersion, type AppStore } from '../../shared/app-engagement';
import { resolveStore, type Installation } from './appUpdates';

const shops = {
  play: { label: 'Google Play', url: 'https://play.google.com/store/apps/details?id=ru.uletay.app' },
  rustore: { label: 'RuStore', url: 'https://www.rustore.ru/catalog/app/ru.uletay.app' },
  ios: { label: 'App Store', url: 'https://apps.apple.com/app/id6837515167' },
};

function installationStore(): AppStore | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS !== 'android') return null;
  let installer = null;
  try { installer = InstallSource?.getInstallerPackageName() ?? null; } catch { /* Use build channel. */ }
  return resolveStore(installer, process.env.EXPO_PUBLIC_DISTRIBUTION_STORE);
}

export function getAppStore(): AppStore {
  return installationStore() ?? (Constants.expoConfig?.extra?.rustorePushProjectId ? 'rustore' : 'play');
}

export const getInstalledVersion = () => Application.nativeApplicationVersion || Constants.expoConfig?.version || '';
export const getStoreLabel = () => shops[getAppStore()].label;

export async function readInstallation(): Promise<Installation | null> {
  const store = installationStore();
  const version = Application.nativeApplicationVersion;
  const build = Number(Application.nativeBuildVersion);
  if (__DEV__ || !store || Application.applicationId !== 'ru.uletay.app'
      || !isAppVersion(version) || !Number.isSafeInteger(build) || build < 1) return null;
  if (store === 'ios' && await Application.getIosApplicationReleaseTypeAsync() !== Application.ApplicationReleaseType.APP_STORE) return null;
  return { store, version, build };
}

export async function openStorePage(review = false): Promise<boolean> {
  const store = getAppStore();
  if (store !== 'ios') {
    try { if (await InstallSource?.openStore(store)) return true; } catch { /* Fall back to HTTPS. */ }
  }
  try {
    await Linking.openURL(shops[store].url + (review && store === 'ios' ? '?action=write-review' : ''));
    return true;
  } catch {
    return false;
  }
}

// The store decides whether a review sheet appears. Never open a link automatically.
export async function requestStoreReview() {
  if (AppState.currentState !== 'active') return;
  if (getAppStore() === 'rustore') await requestRuStoreReview();
  else if (await StoreReview.isAvailableAsync() && AppState.currentState === 'active') await StoreReview.requestReview();
}
