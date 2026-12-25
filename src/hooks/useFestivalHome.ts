import { useMemo } from 'react';
import { useIsFocused, useLinkTo, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useAppData } from '../context/DataContext';
import { openChatAction } from '../navigation/ChatReturn';
import { openHomeArtist } from '../navigation/scheduleNavigation';
import type { RootTabParamList } from '../navigation/types';
import { getFestivalHomeHero, homeEventActions } from '../screens/FestivalHomeProgram';
import {
  buildFestivalHomeModel,
  type FestivalHomeAction,
  type FestivalHomeModel,
} from '../screens/festivalHomeModel';
import { parseDateTime } from '../utils/scheduleHelpers';
import { useChatUnread } from './useChatUnread';
import { useFavorites } from './useFavorites';
import { useNow } from './useNow';

export type HomeNavigation = BottomTabNavigationProp<RootTabParamList, 'HomeTab'>;

export function useFestivalHome(
  navigation: HomeNavigation,
  userId?: number,
  resolveMedia?: (path?: string) => string | undefined,
) {
  const { data } = useAppData();
  const favorites = useFavorites();
  const focused = useIsFocused();
  const linkTo = useLinkTo();
  const route = useRoute<RouteProp<RootTabParamList, 'HomeTab'>>();
  const chatUnread = useChatUnread(focused, userId);
  const model = useMemo(() => buildFestivalHomeModel(data, resolveMedia), [data, resolveMedia]);

  function onAction(action: FestivalHomeAction) {
    switch (action.type) {
      case 'chat': {
        const chat = openChatAction(navigation.getState());
        if (chat) navigation.dispatch(chat);
        break;
      }
      case 'schedule':
        navigation.navigate('ScheduleTab', { screen: 'ScheduleMain', params: { view: action.view } });
        break;
      case 'artist':
        openHomeArtist(navigation, action.id);
        break;
      case 'lineup':
        navigation.navigate('HeadlinersTab', {
          screen: 'HeadlinersMain',
          params: { year: String(action.year), search: action.search },
        });
        break;
    }
  }

  return {
    model,
    headliners: data.headliners,
    focused,
    favorites,
    chatUnread,
    linkTo,
    onAction,
    eventActions: homeEventActions(navigation, favorites),
    openNotifications: route.params?.notifications,
    onNotificationsClosed: () => navigation.setParams({ notifications: undefined }),
  };
}

// Keep the clock in the hero so ticks don't rerender the whole artist list.
export function useFestivalHomeHero(model: FestivalHomeModel, favoriteKeys: string[] = []) {
  const now = useNow(15_000);
  const { startDate, endDate } = model.festival;
  const targetDate = useMemo(() => parseDateTime(startDate, '12:00'), [startDate]);
  return {
    ...getFestivalHomeHero(model, now, favoriteKeys),
    countdown: {
      targetDate,
      festivalStartDate: startDate,
      festivalEndDate: endDate,
      performances: model.schedule,
      appearance: 'hero' as const,
      showLiveBadge: false,
    },
  };
}
