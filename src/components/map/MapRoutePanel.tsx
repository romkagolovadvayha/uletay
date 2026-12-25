import { ios, webStyle } from '../../theme/ios';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CombinedRoute, LatLng } from '../../types/map';
import { ExternalLink } from '../ExternalLink';
import { MotionPressable } from '../MotionPressable';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { appFont, typography } from '../../theme/typography';
import { formatDistance, formatDuration, buildYandexRouteUrl } from '../../utils/map/geo';

type Props = {
  route: CombinedRoute;
  userLocation: LatLng | null;
  onClear: () => void;
  onMinimize: () => void;
  starts: { label: string; choose: () => void }[];
};

export function MapRoutePanel({ route, userLocation, onClear, onMinimize, starts }: Props) {
  const [choosingStart, setChoosingStart] = useState(false);
  const external = route.segments.find((s) => s.kind === 'external');
  const arrival = route.arrivalPoint ?? (external?.coordinates.length ? {
    lat: external.coordinates[external.coordinates.length - 1][1],
    lng: external.coordinates[external.coordinates.length - 1][0],
  } : null);
  const navigatorUrl =
    userLocation && arrival
      ? buildYandexRouteUrl(userLocation, arrival)
      : null;

  return (
    <View style={styles.panel}>
      <Text style={styles.summary}>
        {formatDistance(route.totalDistanceMeters)} · {formatDuration(route.totalDurationSeconds)}
      </Text>
      <Text style={styles.meta}>{route.summary}</Text>
      {route.roadRouteUnavailable ? (
        <Text style={styles.meta} accessibilityLiveRegion="polite">Автомаршрут сейчас недоступен. Показан пеший путь от входа. До фестиваля можно доехать по навигатору.</Text>
      ) : null}
      {navigatorUrl ? (
        <ExternalLink href={navigatorUrl} style={styles.navBtn}>
          <Text style={styles.navText}>Открыть в навигаторе</Text>
        </ExternalLink>
      ) : null}
      <MotionPressable accessibilityRole="button" accessibilityState={{ expanded: choosingStart }}
        onPress={() => setChoosingStart(value => !value)} style={styles.startBtn}>
        <Text style={styles.startText}>{choosingStart ? 'Отменить выбор' : 'Изменить начало маршрута'}</Text>
      </MotionPressable>
      {choosingStart && (
        <View style={styles.startPicker}>
          {starts.map(option => (
            <MotionPressable key={option.label} accessibilityRole="button" onPress={option.choose} style={styles.option}>
              <Text style={styles.clearText}>{option.label}</Text>
            </MotionPressable>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        <MotionPressable accessibilityRole="button" onPress={onMinimize} style={styles.clearBtn}>
          <Text style={styles.clearText}>Свернуть</Text>
        </MotionPressable>
        <MotionPressable accessibilityRole="button" accessibilityLabel="Завершить маршрут" onPress={onClear} style={styles.clearBtn}>
          <Text style={styles.clearText}>Завершить</Text>
        </MotionPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.sm,
  },
  summary: {
    ...typography.body,
    color: colors.text,
    ...appFont('semiBold'),
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
    ...ios.secondary,
  },
  navBtn: {
    minHeight: 44,
    justifyContent: 'center',
    ...ios.button, ...webStyle({ backgroundColor: colors.primary, alignItems: 'center' }),
  },
  navText: {
    ...typography.body,
    color: colors.primary,
    ...webStyle({ color: colors.primaryText }),
  },
  startPicker: { gap: spacing.xs },
  startBtn: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 22, backgroundColor: 'rgba(255,255,255,.08)' },
  startText: { ...typography.artistStage, color: colors.primary },
  option: { minHeight: 44, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255,255,255,.08)' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  clearBtn: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    ...ios.button, paddingHorizontal: 10, backgroundColor: 'rgba(255,255,255,.08)', alignItems: 'center',
  },
  clearText: {
    ...typography.caption,
    color: colors.textMuted,
    ...webStyle({ color: colors.text, fontSize: 15, lineHeight: 20 }),
  },
});
