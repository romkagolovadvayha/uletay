import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text } from 'react-native';
import { useFavorites } from '../context/FavoritesContext';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getNotificationOptInSession, type NotificationOptInReason, type NotificationOptInSession } from '../utils/notification-opt-in';
import { LiquidDialog } from './LiquidDialog';

const LAUNCH_PROMPT_DELAY_MS = 2500;
const PROMPT_COPY: Record<NotificationOptInReason, { title: string; description: string }> = {
  performance: {
    title: 'Напомнить о выступлении?',
    description: 'Напомним за 10 минут до начала выступления.',
  },
  autograph: {
    title: 'Напомнить об автограф-сессии?',
    description: 'Напомним за 10 минут до встречи с артистом.',
  },
  favorite: {
    title: 'Включить уведомления?',
    description: 'Получай новости и напоминания о событиях из твоего плана.',
  },
  'second-launch': {
    title: 'Включить уведомления?',
    description: 'Получай новости и напоминания о событиях из твоего плана.',
  },
};

export function NotificationOptInHost() {
  const { lastAddedFavorite, isReady: favoritesReady, addedToastVisible, planWarning } = useFavorites();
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
    if (addedToastVisible || planWarning) return;
    // Finish the current press/render before presenting the sheet. Cancel a stale
    // attempt if permission, foreground state or the favorite changes meanwhile.
    const frame = requestAnimationFrame(() => {
      const reason = session.offer({ enabled, busy, permission, favoriteType: lastAddedFavorite?.type ?? null, launchPromptReady });
      if (reason) {
        setPrompt(reason);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, enabled, favoritesReady, foreground, addedToastVisible, planWarning, lastAddedFavorite, launchPromptReady, permission, ready, session]);

  const close = () => { if (!busy) setPrompt(null); };
  const enable = () => {
    if (busy) return;
    void enableNotifications().then(granted => { if (granted) setPrompt(null); });
  };

  return <LiquidDialog
    open={prompt !== null && !enabled}
    onClose={close}
    variant="sheet"
    title={prompt ? PROMPT_COPY[prompt].title : ''}
    description={prompt && !feedback ? PROMPT_COPY[prompt].description : undefined}
    actions={[
      { label: busy ? 'Включаем…' : 'Включить', tone: 'primary', disabled: busy || permission === 'denied' || permission === 'unsupported', onPress: enable },
      { label: 'Позже', disabled: busy, onPress: close },
    ]}
  >
    {feedback ? <Text accessibilityRole="alert" selectable style={styles.feedback}>{feedback}</Text> : null}
  </LiquidDialog>;
}

const styles = StyleSheet.create({
  feedback: { ...typography.body, color: colors.competition, fontSize: 13, lineHeight: 18 },
});
