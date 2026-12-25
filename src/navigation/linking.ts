import {
  getPathFromState as getDefaultPathFromState,
  getStateFromPath as getDefaultStateFromPath,
} from '@react-navigation/native';
import type { LinkingOptions, PartialState, NavigationState } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { RootTabParamList } from './types';
import { getSafePushPath } from '../utils/pushNavigation';
import {
  addRuStorePushOpenedListener,
  getInitialRuStorePushPath,
} from '../utils/rustorePushNotifications';
import { decodeSeoRouteParam, encodeSeoRouteId } from '../seo/seoRouteUtils';
import { DEFAULT_FESTIVAL_YEAR, SITE_URL } from '../seo/site';

const prefixes = [
  Linking.createURL('/'),
  ...(Platform.OS !== 'web' ? [SITE_URL] : []),
  ...(Platform.OS === 'web' && typeof window !== 'undefined' ? [window.location.origin] : []),
];

let headlinersInMoreTab = false;

export function setHeadlinersInMoreTab(value: boolean) {
  headlinersInMoreTab = value;
}

function getHeadlinersStateFromPath(path: string): PartialState<NavigationState> | undefined {
  const normalized = path.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const detailMatch = normalized.match(/^\/headliners\/([^/]+)$/);
  const tabName = headlinersInMoreTab ? 'MoreTab' : 'HeadlinersTab';

  const yearMatch = normalized.match(/^\/headliners\/(\d{4})$/);
  if (yearMatch) {
    return {
      routes: [
        {
          name: tabName,
          state: { routes: [{ name: 'HeadlinersMain', params: { year: yearMatch[1] } }], index: 0 },
        },
      ],
      index: 0,
    };
  }

  if (detailMatch) {
    return {
      routes: [
        {
          name: tabName,
          state: {
            routes: [
              {
                name: 'HeadlinerDetail',
                params: { headlinerId: decodeSeoRouteParam(detailMatch[1]) },
              },
            ],
            index: 0,
          },
        },
      ],
      index: 0,
    };
  }

  if (normalized === '/headliners') {
    return {
      routes: [
        {
          name: tabName,
          state: {
            routes: [{ name: 'HeadlinersMain' }],
            index: 0,
          },
        },
      ],
      index: 0,
    };
  }

  return undefined;
}

function getActiveRoute(state: NavigationState | PartialState<NavigationState>) {
  let currentState: NavigationState | PartialState<NavigationState> = state;
  let active = currentState.routes[currentState.index ?? 0];

  while (active?.state) {
    currentState = active.state;
    active = currentState.routes[currentState.index ?? 0];
  }

  return active;
}

export const linking: LinkingOptions<RootTabParamList> = {
  prefixes,
  async getInitialURL() {
    const initialUrl = await Linking.getInitialURL();
    if (initialUrl?.startsWith('uletay://auth')) return null;
    if (initialUrl || Platform.OS === 'web') {
      return initialUrl;
    }
    const response = Notifications.getLastNotificationResponse();
    const path = getSafePushPath(response?.notification.request.content.data?.url);
    if (path) {
      Notifications.clearLastNotificationResponse();
      return Linking.createURL(path);
    }
    const rustorePath = await getInitialRuStorePushPath();
    return rustorePath ? Linking.createURL(rustorePath) : null;
  },
  subscribe(listener) {
    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      if (!url.startsWith('uletay://auth')) listener(url);
    });
    const notificationSubscription =
      Platform.OS === 'web'
        ? null
        : Notifications.addNotificationResponseReceivedListener((response) => {
            const path = getSafePushPath(response.notification.request.content.data?.url);
            if (path) {
              Notifications.clearLastNotificationResponse();
              listener(Linking.createURL(path));
            }
          });
    const rustoreSubscription = addRuStorePushOpenedListener((path) => {
      listener(Linking.createURL(path));
    });

    return () => {
      linkingSubscription.remove();
      notificationSubscription?.remove();
      rustoreSubscription?.remove();
    };
  },
  config: {
    screens: {
      HomeTab: '',
      ChatTab: 'chat',
      MapTab: {
        path: 'map/:poiId?',
        parse: {
          poiId: decodeSeoRouteParam,
          routeTo: value => value === 'true',
          directions: value => value === 'true',
        },
        stringify: {
          poiId: encodeSeoRouteId,
        },
      },
      HelpTab: 'help',
      ScheduleTab: {
        path: 'schedule',
        screens: {
          ScheduleMain: '',
          AutographDetail: {
            path: 'autographs/:sessionId',
            parse: { sessionId: decodeSeoRouteParam },
            stringify: { sessionId: encodeSeoRouteId },
          },
          LiveDetail: {
            path: 'live/:performanceId',
            parse: { performanceId: decodeSeoRouteParam },
            stringify: { performanceId: encodeSeoRouteId },
          },
          FullSchedule: {
            path: 'full/:stageId?',
            parse: { stageId: decodeSeoRouteParam },
            stringify: { stageId: encodeSeoRouteId },
          },
        },
      },
      Autographs: {
        path: 'autographs',
        screens: {
          AutographsMain: '',
          AutographDetail: {
            path: ':sessionId',
            parse: { sessionId: decodeSeoRouteParam },
            stringify: { sessionId: encodeSeoRouteId },
          },
        },
      },
      FavoritesTab: 'favorites',
      PlaylistTab: 'playlist',
      HeadlinersTab: {
        path: 'headliners',
        screens: {
          HeadlinersMain: '',
          HeadlinerDetail: {
            path: ':headlinerId',
            parse: { headlinerId: decodeSeoRouteParam },
            stringify: { headlinerId: encodeSeoRouteId },
          },
        },
      },
      MoreTab: {
        screens: {
          // MoreHome and headliners use custom path serialization below. Declaring
          // their paths here would conflict with HomeTab and HeadlinersTab.
          FoodCourtMain: 'foodcourt',
          FoodCourtDetail: {
            path: 'foodcourt/:vendorId',
            parse: { vendorId: decodeSeoRouteParam },
            stringify: { vendorId: encodeSeoRouteId },
          },
          FestivalAbout: 'about',
          FestivalRules: 'rules',
          Settings: 'settings',
          ArtistWishes: 'wishes',
          UletayQuiz: 'quiz',
          PackingList: 'packing',
          Legal: 'legal',
        },
      },
    },
  },
  getStateFromPath(path, options) {
    const normalized = path.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
    if (normalized === '/more') {
      return {
        routes: [{ name: 'HomeTab' }],
        index: 0,
      };
    }

    // Existing links and notifications still use /autographs. Open the matching
    // program section beneath a detail so Back always leads to the session list.
    const autographMatch = normalized.match(/^\/autographs(?:\/([^/]+))?$/);
    if (autographMatch) {
      const sessionId = autographMatch[1] && decodeSeoRouteParam(autographMatch[1]);
      return {
        index: 0,
        routes: [
          {
            name: 'ScheduleTab',
            state: {
              index: sessionId ? 1 : 0,
              routes: [
                { name: 'ScheduleMain', params: { view: 'autographs' } },
                ...(sessionId ? [{ name: 'AutographDetail', params: { sessionId } }] : []),
              ],
            },
          },
        ],
      };
    }
    const headlinersState = getHeadlinersStateFromPath(path);
    if (headlinersState) {
      return headlinersState;
    }
    return getDefaultStateFromPath(path, options);
  },
  getPathFromState(state, options) {
    const active = getActiveRoute(state);

    if (active?.name === 'Chat') return '/chat';
    if (active?.name === 'AutographDetail') {
      const sessionId = (active.params as { sessionId?: string } | undefined)?.sessionId;
      return sessionId
        ? '/autographs/' + encodeURIComponent(encodeSeoRouteId(sessionId))
        : '/autographs';
    }
    if (active?.name === 'ScheduleMain' && (active.params as { view?: string })?.view === 'autographs') {
      return '/autographs';
    }

    if (active?.name === 'MoreHome') {
      return '/';
    }
    if (active?.name === 'HeadlinersMain') {
      const year = (active.params as { year?: string } | undefined)?.year;
      return `/headliners/${year && /^\d{4}$/.test(year) ? year : DEFAULT_FESTIVAL_YEAR}`;
    }
    if (active?.name === 'HeadlinerDetail') {
      const headlinerId = (active.params as { headlinerId?: string } | undefined)?.headlinerId;
      return headlinerId
        ? `/headliners/${encodeURIComponent(encodeSeoRouteId(headlinerId))}`
        : '/headliners';
    }

    return getDefaultPathFromState(state, options);
  },
};
