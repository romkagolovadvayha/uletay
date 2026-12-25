import React from 'react';
import { useFestivalHome, type HomeNavigation } from '../hooks/useFestivalHome';
import { useWebCommunityAuth } from '../context/CommunityAuthContext.web';
import { useInstalledAppMode } from '../hooks/useInstalledAppMode.web';
import { resolveMediaUrl } from '../config/api';
import { FestivalHomeView } from './FestivalHomeView';

export function FestivalHomeExperience({ navigation }: { navigation: HomeNavigation }) {
  const { session } = useWebCommunityAuth();
  const installed = useInstalledAppMode();
  const {
    model, focused, favorites, chatUnread, linkTo, onAction,
    eventActions, openNotifications, onNotificationsClosed,
  } = useFestivalHome(navigation, session?.user?.id, resolveMediaUrl);
  return (
    <FestivalHomeView
      model={model}
      focused={focused}
      savedIds={model.artists
        .filter((artist) => favorites.isArtistFavorite(artist.id))
        .map((artist) => artist.id)}
      chatUnread={chatUnread}
      favoriteKeys={favorites.favorites}
      eventActions={eventActions}
      openNotifications={openNotifications}
      onNotificationsClosed={onNotificationsClosed}
      showDownloads={!installed}
      onAction={async (action) => onAction(action)}
      onToggleFavorite={async (id) => {
        favorites.toggleArtistFavorite(id);
      }}
      onNavigatePath={async (path) => {
        linkTo(path);
      }}
    />
  );
}
