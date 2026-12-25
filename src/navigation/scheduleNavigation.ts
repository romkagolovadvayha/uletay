import { CommonActions, NavigationProp, StackActions } from '@react-navigation/native';
import { setHeadlinersInMoreTab } from './linking';
import { RootTabParamList, ScheduleStackParamList } from './types';

let headlinersInMoreTab = false;

type NestedTabName = 'ScheduleTab' | 'Autographs' | 'HeadlinersTab' | 'MoreTab';

const NESTED_TABS: NestedTabName[] = ['ScheduleTab', 'Autographs', 'HeadlinersTab', 'MoreTab'];

type NestedStackState = {
  key?: string;
  index?: number;
  routes: { name: string }[];
};

type RootTabNavigation = {
  getState(): {
    index?: number;
    routes: { name: string; state?: NestedStackState }[];
  };
  dispatch: NavigationProp<RootTabParamList>['dispatch'];
};

function getTabMainRoute(tabName: NestedTabName): string {
  switch (tabName) {
    case 'ScheduleTab':
      return 'ScheduleMain';
    case 'Autographs':
      return 'AutographsMain';
    case 'HeadlinersTab':
      return 'HeadlinersMain';
    case 'MoreTab':
      return 'MoreHome';
  }
}

export function popTabStackToMain(
  navigation: RootTabNavigation,
  tabName: NestedTabName,
) {
  const state = navigation.getState();
  const nestedState = state.routes.find((route) => route.name === tabName)?.state;

  if (!nestedState?.key) {
    return;
  }

  const nestedIndex = nestedState.index ?? 0;
  const mainRoute = getTabMainRoute(tabName);
  const currentRoute = nestedState.routes[nestedIndex]?.name;

  if (!currentRoute || currentRoute === mainRoute) {
    return;
  }

  if (nestedIndex > 0) {
    navigation.dispatch({
      ...StackActions.popToTop(),
      target: nestedState.key,
    });
    return;
  }

  navigation.dispatch({
    ...CommonActions.reset({
      index: 0,
      routes: [{ name: mainRoute }],
    }),
    target: nestedState.key,
  });
}

export function popScheduleStackToMain(navigation: RootTabNavigation) {
  popTabStackToMain(navigation, 'ScheduleTab');
}

export function popAutographStackToMain(navigation: RootTabNavigation) {
  popTabStackToMain(navigation, 'Autographs');
}

export function popMoreStackToMain(navigation: RootTabNavigation) {
  popTabStackToMain(navigation, 'MoreTab');
}

export function resetAllNestedTabStacks(navigation: RootTabNavigation) {
  for (const tabName of NESTED_TABS) {
    popTabStackToMain(navigation, tabName);
  }
}

export function popInactiveNestedTabStacks(
  navigation: RootTabNavigation,
  activeTabName?: string,
) {
  for (const tabName of NESTED_TABS) {
    if (tabName !== activeTabName) {
      popTabStackToMain(navigation, tabName);
    }
  }
}

export function syncNestedStacksWithActiveTab(navigation: RootTabNavigation) {
  const state = navigation.getState();
  const activeTabName = state.routes[state.index ?? 0]?.name;
  if (activeTabName !== 'ChatTab') popInactiveNestedTabStacks(navigation, activeTabName);
}

export function openScheduleTabMain(navigation: NavigationProp<RootTabParamList>) {
  navigation.navigate('ScheduleTab', { screen: 'ScheduleMain' });
  popScheduleStackToMain(navigation);
}

export function openAutographsMain(navigation: NavigationProp<RootTabParamList>) {
  navigation.navigate('Autographs', { screen: 'AutographsMain' });
  popAutographStackToMain(navigation);
}

// Menu entries are peers. Start a fresh More stack on every selection, even
// when the previous visit left a mounted screen behind. Keep tab history intact.
export function openMoreSection(
  navigation: Pick<NavigationProp<RootTabParamList>, 'navigate'>,
  { screen, params }: Extract<RootTabParamList['MoreTab'], { screen: string }>,
) {
  navigation.navigate('MoreTab', {
    state: { index: 0, routes: [{ name: screen, params }] },
  });
}

export function openMoreHome(navigation: NavigationProp<RootTabParamList>) {
  navigation.navigate('MoreTab', { screen: 'MoreHome' });
  popMoreStackToMain(navigation);
}

export function popHeadlinersStackToMain(navigation: RootTabNavigation) {
  popTabStackToMain(navigation, 'HeadlinersTab');
}

export function openHeadlinersMain(navigation: NavigationProp<RootTabParamList>) {
  if (headlinersInMoreTab) {
    navigation.navigate('MoreTab', { screen: 'HeadlinersMain' });
    return;
  }

  navigation.navigate('HeadlinersTab', { screen: 'HeadlinersMain' });
  popHeadlinersStackToMain(navigation);
}

// A featured artist is a direct visit from Home. Even a previously mounted
// Artists stack should let Back fall through to the existing Home tab.
export function openHomeArtist(
  navigation: Pick<NavigationProp<RootTabParamList>, 'navigate'>,
  headlinerId: string,
) {
  navigation.navigate('HeadlinersTab', {
    state: { index: 0, routes: [{ name: 'HeadlinerDetail', params: { headlinerId } }] },
  });
}

export function openHeadlinerDetail(
  navigation: NavigationProp<RootTabParamList>,
  headlinerId: string,
) {
  if (headlinersInMoreTab) {
    navigation.navigate('MoreTab', {
      screen: 'HeadlinerDetail',
      params: { headlinerId },
    });
    return;
  }

  navigation.navigate('HeadlinersTab', {
    screen: 'HeadlinerDetail',
    params: { headlinerId },
  });
}

export function syncHeadlinersNavigationTarget(festivalActive: boolean) {
  const next = festivalActive;
  headlinersInMoreTab = next;
  setHeadlinersInMoreTab(next);
}

export function openScheduleMainFromStack(
  navigation: Pick<NavigationProp<ScheduleStackParamList>, 'dispatch' | 'getState'>,
) {
  const state = navigation.getState();

  if ((state.index ?? 0) > 0) {
    navigation.dispatch(StackActions.popToTop());
  }
}

export function createNestedTabListeners(
  navigation: NavigationProp<RootTabParamList>,
  tabName: NestedTabName,
  onTabPress?: (event: { preventDefault: () => void }) => void,
) {
  return {
    blur: () => {
      const state = navigation.getState();
      if (state.routes[state.index].name !== 'ChatTab') popTabStackToMain(navigation, tabName);
    },
    tabPress: (event: { preventDefault: () => void }) => {
      if (onTabPress) {
        onTabPress(event);
        return;
      }

      // The listener opens the section root itself. Prevent the tab bar from
      // replaying stale nested route.params (for example an artist deep link).
      event.preventDefault();

      if (tabName === 'ScheduleTab') {
        openScheduleTabMain(navigation);
        return;
      }

      if (tabName === 'Autographs') {
        openAutographsMain(navigation);
        return;
      }

      if (tabName === 'HeadlinersTab') {
        openHeadlinersMain(navigation);
        return;
      }

      openMoreHome(navigation);
    },
  };
}

export function createFlatTabListeners(navigation: NavigationProp<RootTabParamList>) {
  return {
    tabPress: () => {
      resetAllNestedTabStacks(navigation);
    },
  };
}
