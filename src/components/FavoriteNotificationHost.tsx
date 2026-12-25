import { Platform } from 'react-native';
import { AppDownloadBanner } from './AppDownloadBanner';
import { useAppUpdate } from '../context/AppUpdateContext';
import React from 'react';
import { FavoriteReminderToast } from '../components/FavoriteReminderToast';
import { useProgramPublicationInbox } from '../hooks/useProgramNotice';
import { useFavoriteNotifications } from '../hooks/useFavoriteNotifications';
import { useFestivalActivity } from '../hooks/useFestivalActivity';
import { NotificationOptInHost } from './notification-opt-in-host';

export function FavoriteNotificationHost() {
  useFestivalActivity();
  useProgramPublicationInbox();
  const { suppressNotificationPrompt } = useAppUpdate();
  const { activeReminder, dismissReminder } = useFavoriteNotifications();

  return <>
    <FavoriteReminderToast reminder={activeReminder} onDismiss={dismissReminder} />
    {!suppressNotificationPrompt && (Platform.OS === 'web' ? <AppDownloadBanner /> : <NotificationOptInHost />)}
  </>;
}
