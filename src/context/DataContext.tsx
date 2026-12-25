import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import {
  APP_DATA_CACHE_KEY,
  APP_DATA_VERIFIED_KEY,
  AppDataRefreshResult,
  parseCachedAppData,
  readCachedAppData,
  refreshAppDataInBackground,
} from '../api/appDataApi';
import {
  APP_DATA_REFRESH_INTERVAL_MS,
  CachedAppData,
} from '../config/api';
import { AppData } from '../types';
import { defaultAppData } from '../storage/dataStore';
import { colors } from '../theme/colors';
import { applyWebLineup } from '../utils/webLineup';
import { pendingWebDocument } from '../utils/webDocument';

export type AppDataSource = 'remote' | 'cache' | 'fallback' | 'demo';

type InitialAppData = {
  data: AppData;
  dataSource: AppDataSource;
  fetchedAt: number | null;
};

function readCachedAppDataSync(): CachedAppData | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return null;
  }

  try {
    return parseCachedAppData(localStorage.getItem(APP_DATA_CACHE_KEY), localStorage.getItem(APP_DATA_VERIFIED_KEY));
  } catch {
    return null;
  }
}

function withPreview(data: AppData) {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? applyWebLineup(data, document) : data;
}

function getInitialAppData(): InitialAppData {
  const cached = readCachedAppDataSync();
  if (cached) {
    return {
      data: withPreview(cached.data),
      dataSource: 'cache',
      fetchedAt: cached.fetchedAt,
    };
  }
  return {
    data: withPreview(defaultAppData),
    dataSource: 'fallback',
    fetchedAt: null,
  };
}

type DataContextValue = {
  data: AppData;
  dataSource: AppDataSource;
  isLoading: boolean;
  /** True until the first cache/API result is ready on a cold start (no local data yet). */
  isInitialLoading: boolean;
  refreshData: (force?: boolean) => Promise<AppDataRefreshResult>;
  refreshFailed: boolean;
  isOffline: boolean;
  lastFetchedAt: number | null;
};

const DataContext = createContext<DataContextValue | undefined>(undefined);

export { DataContext };

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [initialData] = useState(getInitialAppData);
  const [bootDocument, setBootDocument] = useState(() =>
    Platform.OS === 'web' && typeof document !== 'undefined'
      ? pendingWebDocument(document, initialData.data.revision, navigator.onLine !== false) : null,
  );
  const [data, setData] = useState<AppData>(initialData.data);
  const [dataSource, setDataSource] = useState<AppDataSource>(initialData.dataSource);
  const [isHydrated, setIsHydrated] = useState(Platform.OS === 'web');
  const [isInitialLoading, setIsInitialLoading] = useState(
    Platform.OS !== 'web' || initialData.dataSource === 'fallback',
  );
  const [isLoading, setIsLoading] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(initialData.fetchedAt);

  const applyCachedData = useCallback((cached: CachedAppData) => {
    setData((current) => current.revision ? current : withPreview(cached.data));
    setDataSource('cache');
    setLastFetchedAt(cached.fetchedAt);
    setIsInitialLoading(false);
  }, []);

  const applyCachedSnapshot = useCallback(async () => {
    const cached = await readCachedAppData();
    if (cached) {
      applyCachedData(cached);
    }
    return cached;
  }, [applyCachedData]);

  const applyFreshData = useCallback((fresh: CachedAppData) => {
    setData((current) => current.revision && current.revision === fresh.data.revision ? current : fresh.data);
    setDataSource('remote');
    setLastFetchedAt(fresh.fetchedAt);
    setIsInitialLoading(false);
  }, []);

  const applyRefreshResult = useCallback(
    (result: AppDataRefreshResult) => {
      if (result.status !== 'not-needed') {
        setBootDocument(null);
        setRefreshFailed(result.status === 'failed');
      }
      if (result.status === 'fresh') {
        applyFreshData(result.cached);
        return;
      }

      if (result.status === 'not-needed') {
        // The hydrated snapshot is already displayed; preserve its object identity.
        return;
      }

      if (result.cached) {
        applyCachedData(result.cached);
      } else {
        // Keep whatever is already on screen, even if storage was cleared while open.
        setIsInitialLoading(false);
      }
    },
    [applyCachedData, applyFreshData],
  );

  const refreshData = useCallback(async (force = false): Promise<AppDataRefreshResult> => {
    if (Platform.OS === 'web' && navigator.onLine === false) {
      setIsOffline(true);
      return { status: 'failed', cached: null };
    }
    if (force) {
      setIsLoading(true);
    }

    try {
      const result = await refreshAppDataInBackground(force);
      applyRefreshResult(result);
      return result;
    } catch {
      const result = { status: 'failed', cached: null } as const;
      applyRefreshResult(result);
      return result;
    } finally {
      if (force) {
        setIsLoading(false);
      }
    }
  }, [applyRefreshResult]);

  useEffect(() => {
    let cancelled = false;
    let appIsActive = AppState.currentState == null || AppState.currentState === 'active';

    const tryRefresh = async (force = false) => {
      try {
        const result = await refreshAppDataInBackground(force);
        if (!cancelled) applyRefreshResult(result);
      } catch {
        if (!cancelled) {
          applyRefreshResult({ status: 'failed', cached: null });
        }
      }
    };

    void (async () => {
      // Web already hydrated synchronously. Do not replace fresh HTML with an older store read.
      if (Platform.OS !== 'web') await applyCachedSnapshot();
      if (cancelled) {
        return;
      }
      setIsHydrated(true);

      // Show the offline snapshot immediately, but always verify it on launch.
      await tryRefresh(true);
    })();

    const refreshInterval = setInterval(() => {
      if (appIsActive) void tryRefresh(true);
    }, APP_DATA_REFRESH_INTERVAL_MS);

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      const becameActive = !appIsActive && nextState === 'active';
      appIsActive = nextState === 'active';
      if (becameActive) void tryRefresh(true);
    });

    const resumeWeb = () => {
      setIsOffline(navigator.onLine === false);
      if (document.visibilityState !== 'hidden') void tryRefresh(true);
    };
    const offlineWeb = () => {
      setIsOffline(true);
      setBootDocument(null);
    };
    if (Platform.OS === 'web') {
      window.addEventListener('online', resumeWeb);
      window.addEventListener('offline', offlineWeb);
      window.addEventListener('focus', resumeWeb);
    }

    return () => {
      cancelled = true;
      clearInterval(refreshInterval);
      appStateSubscription.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('online', resumeWeb);
        window.removeEventListener('offline', offlineWeb);
        window.removeEventListener('focus', resumeWeb);
      }
    };
  }, [applyCachedSnapshot, applyRefreshResult]);

  const value = useMemo(
    () => ({
      data,
      dataSource,
      isLoading,
      isInitialLoading,
      refreshData,
      refreshFailed,
      isOffline,
      lastFetchedAt,
    }),
    [data, dataSource, isLoading, isInitialLoading, refreshData, refreshFailed, isOffline, lastFetchedAt],
  );

  if (!isHydrated) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel="Загружаем данные фестиваля"
        />
      </View>
    );
  }

  if (bootDocument) {
    // React clears the Expo root on mount. Reattach the existing node before
    // paint so links, scroll position and verified text survive the API wait.
    return <div ref={host => {
      if (host && bootDocument.parentNode !== host) host.appendChild(bootDocument);
    }} style={{width:'100%', height:'100%'}}/>;
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useRawAppData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useRawAppData must be used within DataProvider');
  }
  return context;
}

export function useAppData() {
  return useRawAppData();
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
