import { ios, webStyle } from '../theme/ios';
import { Ionicons } from '@expo/vector-icons';
import React, { createElement, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { colors } from '../theme/colors';
import { motion } from '../theme/motion';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { startWebNotificationPermissionRequest, NotificationPermissionStatus } from '../utils/favoriteNotifications';
import { MotionPressable } from './MotionPressable';

function getDisabledSubtitle(permission: NotificationPermissionStatus): string {
  if (permission === 'unsupported') {
    return Platform.OS==='web'?'Нужен HTTPS или браузер с поддержкой уведомлений':'Уведомления недоступны на этом устройстве';
  }
  if (permission === 'denied') {
    return Platform.OS==='web'?'Разрешите уведомления в настройках устройства или браузера':'Разрешите уведомления в настройках устройства';
  }
  if (permission === 'in-app-only') {
    return 'В Safari на iPhone системные push недоступны во вкладке. Напомним внутри приложения, пока сайт открыт. Для push: «Поделиться» → «На экран Домой».';
  }
  return 'Ответы в общем чате и напоминания за 10 минут до выступления или автограф-сессии';
}

function getEnabledSubtitle(): string {
  if (Platform.OS === 'web') {
    return 'Новости, ответы в общем чате и напоминания будут приходить, даже когда сайт закрыт. На iPhone требуется версия с экрана «Домой».';
  }
  return 'Новости, ответы в общем чате, напоминания за 10 минут и карточка избранного события с таймером на экране блокировки';
}

type EnableButtonProps = {
  busy: boolean;
  disabled: boolean;
  onEnable: (webPermissionPromise?: Promise<NotificationPermission> | null) => void;
};

function EnableButton({ busy, disabled, onEnable }: EnableButtonProps) {
  const [webPressed, setWebPressed] = useState(false);
  const reduceMotion = useReducedMotion();

  if (Platform.OS === 'web') {
    return createElement(
      'button',
      {
        type: 'button',
        'data-uletay-control': 'default',
        disabled: disabled || busy,
        onPointerDown: () => setWebPressed(true),
        onPointerUp: () => setWebPressed(false),
        onPointerLeave: () => setWebPressed(false),
        onPointerCancel: () => setWebPressed(false),
        onClick: (event: MouseEvent) => {
          setWebPressed(false);
          event.preventDefault();
          if (disabled || busy) {
            return;
          }
          const webPermissionPromise = startWebNotificationPermissionRequest();
          onEnable(webPermissionPromise);
        },
        style: {
          position: 'relative',
          backgroundColor: colors.primary,
          borderRadius: radius.pill,
          paddingTop: 12,
          paddingBottom: 12,
          paddingLeft: 16,
          paddingRight: 16,
          minHeight: 50,
          width: '100%',
          border: 'none',
          cursor: disabled || busy ? 'not-allowed' : 'pointer',
          opacity: disabled || busy ? 0.45 : 1,
          fontFamily: typography.button.fontFamily,
          fontSize: 17,
          fontWeight: '600',
          color: colors.primaryText,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: webPressed && !reduceMotion && !disabled && !busy ? 'scale(0.97)' : 'scale(1)',
          transition: reduceMotion
            ? 'none'
            : motion.pressTransitionCss,
        },
      },
      busy
        ? createElement(ActivityIndicator, {
            size: 'small',
            color: colors.primaryText,
            accessibilityLabel: 'Включаем уведомления',
          })
        : 'Включить уведомления',
    );
  }

  return (
    <MotionPressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={() => onEnable(undefined)}
      style={[
        styles.enableButton,
        (disabled || busy) && styles.enableButtonDisabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={colors.primaryText}
          accessibilityLabel="Включаем уведомления"
        />
      ) : (
        <Text style={styles.enableLabel}>Включить уведомления</Text>
      )}
    </MotionPressable>
  );
}

export function FavoriteNotificationsCard() {
  const { enabled, permission, ready, busy, feedback, enableNotifications, disableNotifications } =
    useNotificationSettings();

  const enableDisabled = busy || permission === 'denied' || permission === 'unsupported';

  if (!ready) {
    return null;
  }

  if (enabled) {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="notifications" size={22} color={colors.primary} />
          <View style={styles.textWrap}>
            <Text style={styles.title}>Push-уведомления включены</Text>
            <Text style={styles.subtitle}>{getEnabledSubtitle()}</Text>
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
        <Text style={styles.title}>Push-уведомления</Text>
          <Text style={styles.subtitle}>{getDisabledSubtitle(permission)}</Text>
        </View>
      </View>
      <Text style={styles.subtitle}>
        Для доставки новостей идентификатор push-подписки передаётся на сервер приложения и сервисам уведомлений.
        В веб-версии также передаётся избранное для напоминаний. На iPhone для обновления карточки на экране блокировки передаются выбранное событие и идентификатор активности. Уведомления можно отключить в любой момент.
      </Text>
      <EnableButton
        busy={busy}
        disabled={enableDisabled}
        onEnable={(webPermissionPromise) => void enableNotifications(webPermissionPromise)}
      />
      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
    ...ios.card,
  },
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
