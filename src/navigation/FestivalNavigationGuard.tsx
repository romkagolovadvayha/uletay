import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useFestivalActive } from '../hooks/useFestivalActive';
import { getVisibleMainTabRoutes, useMainTabContentFlags } from './mainTabRoutes';
import { navigationRef } from './navigationRef';
import { RootTabParamList } from './types';

// These routes have entry points outside the tab bar, including older push links.
const ALWAYS_AVAILABLE_HIDDEN_TABS = new Set<keyof RootTabParamList>([
  'HelpTab',
  'FavoritesTab',
  'ChatTab',
  'Autographs',
]);

function readGuardState(): {
  currentTab: keyof RootTabParamList | undefined;
  moreNestedRoute: string | null;
} {
  if (!navigationRef.isReady()) {
    return { currentTab: undefined, moreNestedRoute: null };
  }

  const state = navigationRef.getRootState();
  if (!state) return { currentTab: undefined, moreNestedRoute: null };
  const route = state.routes[state.index];
  const currentTab = route?.name as keyof RootTabParamList | undefined;

  if (route?.name !== 'MoreTab' || !route.state) {
    return { currentTab, moreNestedRoute: null };
  }

  return {
    currentTab,
    moreNestedRoute: route.state.routes[route.state.index ?? 0]?.name ?? null,
  };
}

function shouldRedirect(
  visibleTabs: ReadonlySet<keyof RootTabParamList>,
  currentTab: keyof RootTabParamList | undefined,
  moreNestedRoute: string | null,
): boolean {
  if (!currentTab) {
    return false;
  }

  const isAlwaysAvailableHiddenTab = ALWAYS_AVAILABLE_HIDDEN_TABS.has(currentTab);
  const shouldLeaveTab =
    currentTab !== 'MoreTab' && !visibleTabs.has(currentTab) && !isAlwaysAvailableHiddenTab;

  return shouldLeaveTab || (currentTab === 'MoreTab' && moreNestedRoute === 'FestivalAbout');
}

export function FestivalNavigationGuard() {
  const festivalActive = useFestivalActive();
  const content = useMainTabContentFlags();
  const [navRevision, setNavRevision] = useState(0);

  const visibleTabs = useMemo(
    () => new Set(getVisibleMainTabRoutes(festivalActive, content)),
    [content, festivalActive],
  );

  useEffect(() => {
    if (!navigationRef.isReady()) {
      return undefined;
    }

    const sync = () => setNavRevision((revision) => revision + 1);
    sync();
    return navigationRef.addListener('state', sync);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const { currentTab, moreNestedRoute } = readGuardState();
    if (shouldRedirect(visibleTabs, currentTab, moreNestedRoute) && navigationRef.isReady()) {
      navigationRef.navigate('HomeTab');
    }
  }, [festivalActive, navRevision, visibleTabs]);

  return null;
}
