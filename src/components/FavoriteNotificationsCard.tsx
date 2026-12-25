import { ios, webStyle } from '../theme/ios';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { MotionPressable } from './MotionPressable';

export function FavoriteNotificationsCard() {
  const { enabled, permission, ready, busy, feedback, enableNotifications, disableNotifications } =
    useNotificationSettings();

  const enableDisabled = permission === 'denied' || permission === 'unsupported';

  if (!ready) {
    return null;
  }

  const description = permission === 'denied'
    ? 'Разреши уведомления в настройках устройства.'
    : permission === 'unsupported'
      ? 'На этом устройстве уведомления недоступны.'
      : 'Присылаем новости и напоминаем о событиях за 10 минут до начала.';

  if (enabled) {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="notifications" size={22} color={colors.primary} />
          <View style={styles.textWrap}>
            <Text style={styles.title}>Push-уведомления включены</Text>
            <Text style={styles.subtitle}>Напомним о событиях за 10 минут до начала.</Text>
          </View>
        </View>
        <MotionPressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void disableNotifications()}
          style={styles.linkButton}
        >
          {busy ? (
            <ActivityIndicator
              size="small"
              color={colors.textSecondary}
              accessibilityLabel="Отключаем уведомления"
            />
          ) : null}
          <Text style={styles.linkText}>Отключить</Text>
        </MotionPressable>
        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="notifications-outline" size={22} color={colors.textSecondary} />
        <View style={styles.textWrap}>
          <Text style={styles.title}>Уведомления о событиях</Text>
          {!feedback && <Text style={styles.subtitle}>{description}</Text>}
        </View>
      </View>
      {!enableDisabled && <MotionPressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void enableNotifications()}
        style={[styles.enableButton, busy && styles.enableButtonDisabled]}>
        {busy ? <ActivityIndicator size="small" color={colors.primaryText} accessibilityLabel="Включаем уведомления"/>
          : <Text style={styles.enableLabel}>Включить уведомления</Text>}
      </MotionPressable>}
      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  textWrap: {
    flex: 1,
    gap: 4,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.text,
    fontSize: 14,
    ...webStyle({ fontSize: 17, lineHeight: 22 }),
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    ...ios.secondary,
  },
  enableButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    ...ios.button,
  },
  enableButtonDisabled: {
    opacity: 0.45,
  },
  enableLabel: {
    ...typography.button,
    color: colors.primaryText,
    fontSize: 14,
    ...webStyle({ fontSize: 17, lineHeight: 22 }),
  },
  feedback: {
    ...typography.body,
    color: colors.competition,
    fontSize: 12,
    lineHeight: 16,
    ...ios.caption,
  },
  linkButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    ...webStyle({ minHeight: 44 }),
  },
  linkText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
    textDecorationLine: 'underline',
    ...ios.secondary,
  },
});
