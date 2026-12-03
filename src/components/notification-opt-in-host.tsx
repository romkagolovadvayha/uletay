import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text } from 'react-native';
import { useFavorites } from '../context/FavoritesContext';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { NOTIFICATION_SUBSCRIPTION_NOTICE, startWebNotificationPermissionRequest } from '../utils/favoriteNotifications';
import { getNotificationOptInSession, type NotificationOptInReason, type NotificationOptInSession } from '../utils/notification-opt-in';
import { LiquidDialog } from './LiquidDialog';

const LAUNCH_PROMPT_DELAY_MS = 2500;
const PROMPT_COPY: Record<NotificationOptInReason, { title: string; description: string }> = {
  performance: {
    title: 'Напомнить о выступлении?',
    description: 'Напомним за 10 минут до начала избранного выступления. Также будут приходить новости фестиваля и изменения расписания.',
  },
  autograph: {
    title: 'Напомнить об автограф-сессии?',
    description: 'Напомним за 10 минут до начала избранной автограф-сессии. Также будут приходить новости фестиваля и изменения расписания.',
  },
  favorite: {
    title: 'Будь в курсе Улетая',
    description: 'Включи уведомления, чтобы получать новости фестиваля, изменения расписания и напоминания об избранных событиях.',
  },
  'second-launch': {
    title: 'Будь в курсе Улетая',
    description: 'Новости фестиваля, изменения расписания и напоминания об избранных событиях — прямо на твоём устройстве.',
  },
};

export function NotificationOptInHost() {
  const { lastAddedFavorite, isReady: favoritesReady, hideAddedToast } = useFavorites();
  const { enabled, permission, ready, busy, feedback, enableNotifications } = useNotificationSettings();
  const [session, setSession] = useState<NotificationOptInSession | null>(null);
  const [prompt, setPrompt] = useState<NotificationOptInReason | null>(null);
  const [launchPromptReady, setLaunchPromptReady] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');

  useEffect(() => {
    let active = true;
    void getNotificationOptInSession().then(value => {
      if (active) setSession(value);
    }).catch(() => undefined);
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!ready || !favoritesReady || !foreground || !session) return;
    const timer = setTimeout(() => setLaunchPromptReady(true), LAUNCH_PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [favoritesReady, foreground, ready, session]);

  useEffect(() => {
    if (!ready || !favoritesReady || !foreground || !session) return;
    // Finish the current press/render before presenting the sheet. Cancel a stale
    // attempt if permission, foreground state or the favorite changes meanwhile.
    const frame = requestAnimationFrame(() => {
      const reason = session.offer({ enabled, busy, permission, favoriteType: lastAddedFavorite?.type ?? null, launchPromptReady });
      if (reason) {
        hideAddedToast();
        setPrompt(reason);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, enabled, favoritesReady, foreground, hideAddedToast, lastAddedFavorite, launchPromptReady, permission, ready, session]);

  const close = () => { if (!busy) setPrompt(null); };
  const enable = () => {
    if (busy) return;
    // Start the browser request in the click handler, before any asynchronous work.
    const webPermission = startWebNotificationPermissionRequest();
    void enableNotifications(webPermission).then(granted => { if (granted) setPrompt(null); });
  };

  return <LiquidDialog
    open={prompt !== null && !enabled}
    onClose={close}
    variant="sheet"
    title={prompt ? PROMPT_COPY[prompt].title : ''}
    description={prompt ? PROMPT_COPY[prompt].description : undefined}
    actions={[
      { label: busy ? 'Включаем…' : 'Включить', tone: 'primary', disabled: busy || permission === 'denied' || permission === 'unsupported', onPress: enable },
      { label: 'Позже', disabled: busy, onPress: close },
    ]}
  >
    <Text style={styles.notice}>{NOTIFICATION_SUBSCRIPTION_NOTICE}</Text>
    {feedback ? <Text accessibilityRole="alert" selectable style={styles.feedback}>{feedback}</Text> : null}
  </LiquidDialog>;
}

const styles = StyleSheet.create({
  notice: { ...typography.body, color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  feedback: { ...typography.body, color: colors.competition, fontSize: 13, lineHeight: 18 },
});
