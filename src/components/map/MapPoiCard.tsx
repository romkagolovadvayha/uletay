import { ios, webStyle } from '../../theme/ios';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton } from '../PrimaryButton';
import { ExternalLink } from '../ExternalLink';
import { MotionPressable } from '../MotionPressable';
import { colors } from '../../theme/colors';
import { mapColors } from '../../theme/map';
import { spacing } from '../../theme/spacing';
import { appFont, typography } from '../../theme/typography';
import type { LatLng, MapPoiProperties, UserLocationState } from '../../types/map';
import { formatDistance, haversineMeters, buildYandexRouteUrl } from '../../utils/map/geo';
import { getPoiIconName, POI_CATEGORY_LABELS } from '../../utils/map/layerStyles';

type Props = {
  poi: GeoJSON.Feature<GeoJSON.Point, MapPoiProperties>;
  userLocation?: UserLocationState | null;
  outsideTerritory?: boolean;
  festivalCenter?: LatLng;
  onRoute: () => void;
  routeStartName?: string;
  onOpenLink?: () => void;
  routing?: boolean;
  routeError?: string | null;
};

function walkMinutes(distanceM: number): number {
  return Math.max(1, Math.round(distanceM / 80));
}

export function MapPoiCard({
  poi,
  userLocation,
  outsideTerritory = false,
  festivalCenter,
  onRoute,
  routeStartName,
  onOpenLink,
  routing,
  routeError,
}: Props) {
  const { name, category, description } = poi.properties;
  const icon = getPoiIconName(category);
  const categoryLabel = POI_CATEGORY_LABELS[category];

  const distanceM = useMemo(() => {
    if (!userLocation) return null;
    const [lng, lat] = poi.geometry.coordinates;
    return haversineMeters(userLocation, { lat, lng });
  }, [poi.geometry.coordinates, userLocation]);

  const festivalDistanceM = useMemo(() => {
    if (!userLocation || !festivalCenter) return null;
    return haversineMeters(userLocation, festivalCenter);
  }, [userLocation, festivalCenter]);

  const festivalNavUrl = useMemo(() => {
    if (!festivalCenter) return null;
    return buildYandexRouteUrl(userLocation ?? null, festivalCenter);
  }, [festivalCenter, userLocation]);

  const title = name.trim().toLocaleLowerCase('ru');
  const categoryText = categoryLabel?.trim().toLocaleLowerCase('ru') === title ? null : categoryLabel;
  const note = description?.trim().toLocaleLowerCase('ru') === title ? null : description;
  const details = categoryText || note ? (
    <View style={styles.details}>
      <View style={styles.iconBox}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.detailText}>
        {categoryText ? <Text style={styles.categoryText}>{categoryText}</Text> : null}
        {note ? <Text style={styles.subtitle}>{note}</Text> : null}
      </View>
    </View>
  ) : null;

  if (poi.properties.status === 'closed') {
    return <View style={styles.card}>
      {details}
      <Text style={styles.subtitle}>Сейчас закрыто. Выберите другую точку для маршрута.</Text>
    </View>;
  }

  if (outsideTerritory) {
    return (
      <View style={styles.card}>
        {details}
        <Text style={styles.territoryNote}>
          Вы вне площадки — маршрут построим до въезда по улицам, затем по тропинкам фестиваля.
          {' '}Для этого ваши координаты передаются на сервер приложения и сервису маршрутизации (Яндекс или OSRM).
        </Text>

        {festivalDistanceM != null ? (
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{formatDistance(festivalDistanceM)}</Text>
              <Text style={styles.statLabel}>до фестиваля</Text>
            </View>
          </View>
        ) : null}

        <PrimaryButton
          label={routing ? 'Строим маршрут…' : 'Построить маршрут'}
          onPress={onRoute}
          loading={routing}
          style={styles.primary}
        />
        <Text style={styles.routeHint}>По дорогам и тропинкам площадки</Text>
        {routeError ? <Text style={styles.routeError}>{routeError}</Text> : null}

        {festivalNavUrl ? (
          <ExternalLink href={festivalNavUrl} style={styles.linkBtn}>
            <Text style={styles.linkText}>Только до фестиваля в Яндекс.Навигаторе</Text>
          </ExternalLink>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {details}
      {distanceM != null ? (
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{walkMinutes(distanceM)} мин</Text>
            <Text style={styles.statLabel}>пешком</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{formatDistance(distanceM)}</Text>
            <Text style={styles.statLabel}>расстояние</Text>
          </View>
        </View>
      ) : null}

      <PrimaryButton
        label={routing ? 'Строим маршрут…' : 'Построить маршрут'}
        onPress={onRoute}
        loading={routing}
        style={styles.primary}
      />
      <Text style={styles.routeHint}>{routeStartName ? 'Начало пути — ' + routeStartName
        : userLocation ? 'Пешком по дорожкам площадки' : 'Пешком от входа на фестиваль'}</Text>
      {routeError ? <Text style={styles.routeError}>{routeError}</Text> : null}
      {onOpenLink ? (
        <MotionPressable accessibilityRole="button" onPress={onOpenLink} style={styles.linkBtn}>
          <Text style={styles.linkText}>Подробнее</Text>
        </MotionPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,.065)',
  },
  detailText: { flex: 1, gap: spacing.xs },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,

    ...ios.secondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    borderRadius: 20,
    padding: 14,
    gap: spacing.xs,
    backgroundColor: 'rgba(255,255,255,.055)',
  },
  statValue: {
    ...typography.body,
    color: colors.text,
    ...appFont('semiBold'),
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  primary: {
    width: '100%',
    ...webStyle({ minHeight: 46, paddingVertical: 12 }),
  },
  categoryText: {
    ...typography.caption,
    color: colors.primary,
    ...webStyle({ color: colors.textSecondary, fontSize: 13, lineHeight: 18, textTransform: 'none' }),
  },
  routeHint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: -spacing.xs,
  },
  routeError: {
    ...typography.caption,
    color: colors.live,
    textAlign: 'center',

    ...ios.errorText,
  },
  territoryNote: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  linkBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    ...typography.body,
    color: mapColors.routeInternal,
  },
});
