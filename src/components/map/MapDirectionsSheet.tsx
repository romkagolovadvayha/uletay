import { ios } from '../../theme/ios';
import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { DeferredIonicons } from '../DeferredIonicons';
import { MotionPressable } from '../MotionPressable';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { appFont, typography } from '../../theme/typography';
import type { LatLng } from '../../types/map';
import { openExternalUrl } from '../../utils/openExternalUrl';
import { buildGoogleMapsRouteUrl, buildYandexRouteUrl } from '../../utils/map/geo';
import { transferInfo } from '../../utils/map/transferInfo';
import { ExternalLink, isExternalLinkVisible } from '../ExternalLink';
import type { FestivalRulesBlock, FestivalRulesTab } from '../../types';

type Props = {
  center: LatLng;
  location: string;
  year: number;
  preliminary: boolean;
  rules: FestivalRulesTab[];
};

function destination(center: LatLng) {
  return `${center.lat},${center.lng}`;
}

async function openYandexNavigator(center: LatLng) {
  const appUrl = `yandexnavi://build_route_on_map?lat_to=${center.lat}&lon_to=${center.lng}`;
  try {
    if (await Linking.canOpenURL(appUrl)) {
      await Linking.openURL(appUrl);
      return;
    }
  } catch {
    // A registered app can become unavailable between the check and openURL.
  }
  openExternalUrl(buildYandexRouteUrl(null, center));
}

function openSystemMaps(center: LatLng, label: string) {
  const point = destination(center);
  if (Platform.OS === 'ios') {
    openExternalUrl(`https://maps.apple.com/?daddr=${point}&dirflg=d`);
    return;
  }
  if (Platform.OS === 'android') {
    openExternalUrl(`geo:${point}?q=${point}(${encodeURIComponent(label)})`);
    return;
  }
  openExternalUrl(buildGoogleMapsRouteUrl(center));
}

function RouteButton({ icon, label, onPress }: {
  icon: React.ComponentProps<typeof DeferredIonicons>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <MotionPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.routeButton}>
      <DeferredIonicons name={icon} size={22} color={colors.text} />
      <Text style={styles.routeButtonText}>{label}</Text>
      <DeferredIonicons name="chevron-forward" size={16} color={colors.textMuted} />
    </MotionPressable>
  );
}

function CopyEntrance({ center }: { center: LatLng }) {
  const [status, setStatus] = useState<'copied' | 'manual'>();
  const coordinates = `${center.lat.toFixed(6)}, ${center.lng.toFixed(6)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(coordinates);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  };
  return (
    <View>
      <MotionPressable accessibilityRole="button" accessibilityLabel="Скопировать координаты въезда"
        onPress={() => void copy()} style={styles.routeButton}>
        <DeferredIonicons name={status === 'copied' ? 'checkmark' : 'copy-outline'} size={22} color={colors.text} />
        <Text accessibilityLiveRegion="polite" style={styles.routeButtonText}>
          {status === 'copied' ? 'Координаты скопированы' : 'Скопировать координаты въезда'}
        </Text>
      </MotionPressable>
      {status === 'manual' && (
        <View accessibilityLiveRegion="polite" style={styles.copyFallback}>
          <Text style={styles.description}>Выделите и скопируйте координаты вручную.</Text>
          <Text selectable style={styles.location}>{coordinates}</Text>
        </View>
      )}
    </View>
  );
}

function TransferSection({ title, blocks, fallback }: { title: string; blocks: FestivalRulesBlock[]; fallback: string }) {
  if (!blocks.length) return <View style={styles.transfer}>
    <Text style={styles.transferTitle}>{title}</Text>
    <Text style={styles.description}>{fallback}</Text>
  </View>;
  return <>{blocks.map((block, index) => <View key={index} style={styles.transfer}>
    <Text style={styles.transferTitle}>{block.title}</Text>
    {block.paragraphs?.map((text, i) => <Text key={i} style={styles.description}>{text}</Text>)}
    {block.items?.map((text, i) => <Text key={i} style={styles.description}>• {text}</Text>)}
    {block.link && <ExternalLink href={block.link.url} style={styles.routeButton}>
      <Text style={[styles.routeButtonText, { color: colors.primary }]}>{block.link.label}</Text>
      <DeferredIonicons name="open-outline" size={18} color={colors.primary} />
    </ExternalLink>}
  </View>)}</>;
}

export function MapDirectionsSheet({ center, location, year, preliminary, rules }: Props) {
  const transfer = transferInfo(rules, year, isExternalLinkVisible);
  return (
    <View style={styles.root}>
      <Text style={styles.location}>{location}</Text>
      <Text style={styles.description}>
        {preliminary ? 'Перед поездкой уточните расположение въезда у организаторов.'
          : 'Выберите навигатор, чтобы построить маршрут до въезда на фестиваль.'}
      </Text>
      <View style={styles.routeGroup}>
        {Platform.OS !== 'web' &&
          <RouteButton icon="navigate" label="Яндекс Навигатор" onPress={() => void openYandexNavigator(center)} />}
        <RouteButton icon="map" label="Яндекс Карты" onPress={() => openExternalUrl(buildYandexRouteUrl(null, center))} />
        <RouteButton icon="apps" label={Platform.OS === 'web' ? 'Google Карты' : 'Другие карты'}
          onPress={() => openSystemMaps(center, location)} />
        {Platform.OS === 'web' && <CopyEntrance key={destination(center)} center={center} />}
      </View>
      <TransferSection title="Трансфер на фестиваль" blocks={transfer.outbound}
        fallback={`Расписание рейсов и места посадки на ${year} год пока не опубликованы в приложении.`} />
      <TransferSection title="Обратная дорога" blocks={transfer.inbound}
        fallback="Время и место отправления обратных рейсов пока не указаны." />
    </View>
  );
}

const styles = StyleSheet.create({
  routeGroup: { borderRadius: 22, backgroundColor: 'rgba(255,255,255,.055)', overflow: 'hidden' },
  root: { gap: spacing.md },
  transfer: { gap: spacing.sm, padding: spacing.md, backgroundColor: 'rgba(255,255,255,.055)', borderRadius: 22 },
  transferTitle: { ...appFont('bold'), color: colors.text, fontSize: 16, lineHeight: 21 },
  location: { ...typography.body, color: colors.text, ...ios.secondary },
  description: { ...typography.body, color: colors.textSecondary, lineHeight: 20 ,
    ...ios.secondary,
  },
  routeButton: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  routeButtonText: { ...appFont('regular'), color: colors.text, flex: 1, fontSize: 17, lineHeight: 22 },
  copyFallback: { paddingHorizontal: 16, paddingBottom: 16, gap: spacing.sm },
});
