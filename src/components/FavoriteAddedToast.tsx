import { ios } from '../theme/ios';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { useFavorites } from '../context/FavoritesContext';
import { PlanWarningSheet } from './PlanWarningSheet';
import { navigateToMySchedule, navigationRef } from '../navigation/navigationRef';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { MotionPressable } from './MotionPressable';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {NATIVE_NAV_HEIGHT} from '../theme/native-festival';

const TAB_BAR_OFFSET = Platform.select({ ios: 96, android: 84, default: 116 });
const AUTO_HIDE_MS = 5000;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TOAST_ENTER = FadeInDown.duration(220).easing(EASE_OUT);
const TOAST_EXIT = FadeOutDown.duration(170).easing(EASE_OUT);
const REDUCED_TOAST_ENTER = FadeIn.duration(160).easing(EASE_OUT);
const REDUCED_TOAST_EXIT = FadeOut.duration(120).easing(EASE_OUT);

export function FavoriteAddedToast() {
  return <>
    <PlanWarningSheet />
    <FavoriteEditToast />
  </>;
}

function FavoriteEditToast() {
  const { lastEdit, hideAddedToast, storageError, undoFavorite } = useFavorites();
  const reduceMotion = useReducedMotion();
  const insets=useSafeAreaInsets();

  useEffect(() => {
    if (!lastEdit) {
      return;
    }

    const timer = setTimeout(() => {
      hideAddedToast();
    }, AUTO_HIDE_MS);

    return () => clearTimeout(timer);
  }, [lastEdit, hideAddedToast]);

  if (!lastEdit) {
    return null;
  }

  const plan = lastEdit.type === 'performance' || lastEdit.type === 'autograph';
  const message = plan
    ? lastEdit.added ? 'Добавлено в план' : 'Убрано из плана'
    : lastEdit.added ? 'Добавлено в избранное' : 'Убрано из избранного';
  const handleNavigate = () => {
    hideAddedToast();
    if (plan && navigationRef.isReady()) {
      navigationRef.navigate('ScheduleTab', { screen: 'ScheduleMain', params: { view: 'plan' } });
    } else if (!plan) navigateToMySchedule();
  };

  return (
    <Animated.View
      nativeID="festival-favorite-toast"
      pointerEvents="box-none"
      style={[styles.host,Platform.OS!=='web'&&{bottom:NATIVE_NAV_HEIGHT+12+insets.bottom}]}
      accessibilityLiveRegion="polite"
      entering={reduceMotion ? REDUCED_TOAST_ENTER : TOAST_ENTER}
      exiting={reduceMotion ? REDUCED_TOAST_EXIT : TOAST_EXIT}
    >
      <View style={styles.toast}>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={message + (plan ? '. Открыть мой план' : '. Открыть избранное')}
          onPress={handleNavigate}
          style={styles.link}
        >
          <Text style={styles.message}>{message} ›</Text>
          {storageError && <Text style={styles.warning}>Только до закрытия приложения</Text>}
        </MotionPressable>
        <MotionPressable accessibilityRole="button" onPress={undoFavorite} style={styles.button}>
          <Text style={styles.buttonText}>Отменить</Text>
        </MotionPressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    bottom: TAB_BAR_OFFSET,
    alignItems: 'center',
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,

    paddingVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    maxWidth: 420,
    shadowColor: colors.background,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    ...ios.glass,
    borderWidth: 0,
  },
  link: { flexShrink: 1, minHeight: 44, justifyContent: 'center' },
  warning: { ...typography.body, color: colors.textSecondary, fontSize: 11, lineHeight: 14 },
  message: {
    ...typography.body,
    color: colors.text,
    fontSize: 13,
    flexShrink: 1,
    ...ios.secondary,
    ...(Platform.OS!=='web'?{fontSize:11,lineHeight:16}:{}),
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44, justifyContent: 'center',
  },
  buttonText: {
    ...typography.button,
    color: colors.primaryText,
    fontSize: 12,
    letterSpacing: 0.3,
    ...ios.caption,
    ...(Platform.OS!=='web'?{fontSize:10,lineHeight:14}:{}),
  },
});
