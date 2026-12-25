import { OFFLINE_INSTRUCTIONS } from '../constants/help';
import { ScreenHeader } from '../components/ScreenHeader';
import { resolveMapData } from '../components/map/map-data';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import * as Linking from 'expo-linking';
import React, { createElement, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MotionPressable } from '../components/MotionPressable';
import { LiquidDialog } from '../components/LiquidDialog';
import { NativeButton } from '../components/festival-native/native-controls';
import { useAppData } from '../context/DataContext';
import { useUserLocation } from '../hooks/useUserLocation';
import type { RootTabParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { festivalNative as f } from '../theme/native-festival';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { formatDistance, haversineMeters, isInsideTerritory } from '../utils/map/geo';
import { poiCoordinate } from '../utils/map/poiData';
import { hasPreliminaryPlan, helpPoints, rememberHelpStart } from '../utils/map/visit';

type Navigation = BottomTabNavigationProp<RootTabParamList, 'HelpTab'>;
type Props = { navigation: Navigation };

export function HelpScreen({ navigation }: Props) {
  const { data: appData, dataSource } = useAppData();
  const data = useMemo(() => resolveMapData(appData, dataSource), [appData, dataSource]);
  const insets = useSafeAreaInsets();
  const { location, status, requestPermission } = useUserLocation(false);
  const [coordinatesVisible, setCoordinatesVisible] = useState(false);
  const [coordinatesCopied, setCoordinatesCopied] = useState(false);
  const [openInstruction, setOpenInstruction] = useState<number | null>(0);
  const [chooser, setChooser] = useState<'origin' | 'medical' | 'security' | null>(null);
  const [originId, setOriginId] = useState<string | null>(null);
  const [choices, setChoices] = useState<{ medical?: string; security?: string }>({});
  const preliminary = hasPreliminaryPlan(data.festival.year, data.mapZones, data.mapPois);
  const landmarks = useMemo(() => {
    const categories = ['stage', 'entrance', 'parking'];
    return (data.mapPois?.features ?? []).filter(({ properties: p }) =>
      categories.includes(p.category) && p.status !== 'closed' &&
      !data.mapZones?.features.some(z => z.properties.id === p.sourceZoneId &&
        (z.properties.parentZoneId || z.properties.accessRestricted)))
      .sort((a, b) => categories.indexOf(a.properties.category) - categories.indexOf(b.properties.category));
  }, [data.mapPois, data.mapZones]);
  const start = landmarks.find(item => item.properties.id === originId);
  const onSite = location && isInsideTerritory(location, data.festivalMap);
  const origin = start ? poiCoordinate(start, data.mapZones) : onSite ? location : null;
  const points = {
    medical: helpPoints(data.mapPois, 'medical', origin),
    security: helpPoints(data.mapPois, 'security', origin),
  };
  const landmark = useMemo(() => {
    if (!location || !onSite) return null;
    const candidates = (data.mapPois?.features ?? []).filter((poi) =>
      ['stage', 'entrance', 'info', 'medical', 'security'].includes(poi.properties.category),
    );
    return [...candidates].sort(
      (a, b) =>
        haversineMeters(location, poiCoordinate(a)) -
        haversineMeters(location, poiCoordinate(b)),
    )[0] ?? null;
  }, [data.mapPois, location, onSite]);

  const coordinatesText = location
    ? `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`
    : null;

  const useDevice = () => {
    setOriginId(null);
    if (!location) void requestPermission();
  };
  const copyOnly = Platform.OS === 'web' && (typeof navigator === 'undefined' || !navigator.share);
  const shareCoordinates = async () => {
    if (!coordinatesText) return;
    const message = 'Мои координаты: ' + coordinatesText;
    try {
      if (Platform.OS !== 'web') await Share.share({ message });
      else if (!copyOnly) await navigator.share({ text: message });
      else {
        await navigator.clipboard.writeText(coordinatesText);
        setCoordinatesCopied(true);
      }
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') setCoordinatesVisible(true);
    }
  };

  const page = <>
      <ScreenHeader back title="Экстренная помощь" titleId="festival-help-title" inset={Platform.OS === 'web'} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: f.content.paddingBottom + insets.bottom }]}>
        <View style={styles.emergency}>
          <View style={styles.row}>
            <View style={[styles.icon, styles.iconEmergency]}>
              <Ionicons name="call" size={24} color={colors.text} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Экстренная служба 112</Text>
              <Text style={styles.caption}>Только при угрозе жизни, здоровью или безопасности</Text>
            </View>
          </View>
          <NativeButton primary icon="call-outline" label="Позвонить 112" onPress={() => void Linking.openURL('tel:112')} />
        </View>

        {data.festivalMap?.enabled ? <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Откуда идти</Text>
            <Text style={styles.caption} accessibilityLiveRegion="polite">
              {start?.properties.name ?? (onSite ? 'Моё местоположение' : location
                ? 'Вы вне площадки. Выберите ориентир на фестивале.'
                : status === 'denied' || status === 'unavailable'
                  ? 'Геопозиция недоступна. Выберите ориентир рядом с вами.'
                  : 'Укажите ближайший ориентир или определите своё местоположение.')}
            </Text>
            <View style={styles.twoActions}>
              {landmarks.length > 0 && <NativeButton label={start ? 'Изменить' : 'Ориентир'} icon="flag-outline"
                style={styles.flex} onPress={() => setChooser('origin')} />}
              <NativeButton label={status === 'loading' ? 'Ищем…' : 'Я здесь'} icon="locate-outline"
                style={styles.flex} disabled={status === 'loading' || Boolean(!start && onSite)} onPress={useDevice} />
            </View>
            {preliminary && <Text style={styles.notice}>Расположение пунктов помощи может измениться. Сверяйтесь с указателями на площадке.</Text>}
          </View>
          {(['medical', 'security'] as const).map(kind => {
            const list = points[kind];
            const selected = list.find(({ poi }) => poi.properties.id === choices[kind]) ?? list[0];
            const medical = kind === 'medical';
            return <HelpCard key={kind}
              icon={medical ? 'medkit' : 'shield-checkmark'}
              title={medical ? 'Медпункт' : 'Охрана'}
              detail={selected
                ? selected.poi.properties.name + (selected.distance == null ? '' : ' · ' + formatDistance(selected.distance) + ' по прямой')
                : 'Пункт на карте пока не отмечен. Обратитесь к сотруднику фестиваля.'}
              action={selected ? origin ? 'Маршрут' : 'На карте' : undefined}
              onChoose={list.length > 1 ? () => setChooser(kind) : undefined}
              onAction={() => navigation.navigate('MapTab', {
                poiId: selected.poi.properties.id, routeTo: Boolean(origin),
                originPoiId: start?.properties.id ?? (origin ? rememberHelpStart(origin) : undefined),
              })}
            />;
          })}
        </> : <Text style={styles.caption}>Карта пунктов помощи пока недоступна. Обратитесь к сотруднику фестиваля.</Text>}

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name="locate" size={22} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Моё положение</Text>
              <Text style={styles.caption}>
                {coordinatesText
                  ? `${coordinatesText}${landmark ? ` · рядом: ${landmark.properties.name}` : ''}`
                  : status === 'denied'
                    ? 'Доступ к геопозиции запрещён'
                    : 'Покажем координаты крупно для сотрудника'}
              </Text>
            </View>
          </View>
          <View style={styles.twoActions}>
            <NativeButton
              label={coordinatesText ? 'Показать' : 'Определить'}
              onPress={() => coordinatesText ? setCoordinatesVisible(true) : void requestPermission()}
              style={styles.flex}
            />
            <NativeButton
              label={copyOnly ? 'Скопировать' : 'Отправить'}
              disabled={!coordinatesText}
              onPress={() => void shareCoordinates()}
              style={styles.flex}
            />
          </View>
          {coordinatesCopied && <Text style={styles.caption} accessibilityLiveRegion="polite">Координаты скопированы</Text>}
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Офлайн-инструкции</Text>
          {OFFLINE_INSTRUCTIONS.map((item, index) => {
            const open = openInstruction === index;
            return (
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                key={item.title}
                onPress={() => setOpenInstruction(open ? null : index)}
                style={styles.instruction}
              >
                <View style={styles.instructionHeader}>
                  <Text style={styles.instructionTitle}>{item.title}</Text>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                </View>
                {open ? <Text style={styles.instructionBody}>{item.body}</Text> : null}
              </MotionPressable>
            );
          })}
        </View>
      </ScrollView>

      <LiquidDialog variant="sheet" open={Boolean(chooser)} onClose={() => setChooser(null)}
        title={chooser === 'origin' ? 'Выберите ориентир' : chooser === 'medical' ? 'Медпункты' : 'Охрана'}>
        {chooser && (chooser === 'origin' ? landmarks.map(poi => ({ poi, distance: null })) : points[chooser])
          .map(({ poi, distance }) => {
            const id = poi.properties.id;
            const checked = chooser === 'origin' ? id === originId : id === (choices[chooser] ?? points[chooser][0]?.poi.properties.id);
            return <MotionPressable key={id} accessibilityRole="radio" accessibilityState={{ checked }}
              style={styles.option} onPress={() => {
                if (chooser === 'origin') setOriginId(id);
                else setChoices(previous => ({ ...previous, [chooser]: id }));
                setChooser(null);
              }}>
              <View style={styles.flex}>
                <Text style={styles.instructionTitle}>{poi.properties.name}</Text>
                {distance != null && <Text style={styles.caption}>{formatDistance(distance)} по прямой</Text>}
              </View>
              <Ionicons name={checked ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={checked ? colors.primary : colors.textMuted} />
            </MotionPressable>;
          })}
      </LiquidDialog>
      <LiquidDialog open={coordinatesVisible} onClose={() => setCoordinatesVisible(false)}
        title="Мои координаты" description="Сообщите эти координаты сотруднику фестиваля."
        actions={[{ label: 'Готово', tone: 'primary', onPress: () => setCoordinatesVisible(false) }]}>
        <Text selectable style={styles.webCoordinates}>{coordinatesText}</Text>
        {location?.accuracy != null ? <Text style={styles.webAccuracy}>Точность около {formatDistance(location.accuracy)}</Text> : null}
      </LiquidDialog>
    </>;
  return Platform.OS === 'web'
    ? createElement('section', { className: 'fest-screen', 'aria-labelledby': 'festival-help-title', style: { display: 'flex', flexDirection: 'column', overflow: 'hidden' } },
      createElement('div', { className: 'fest-inner', style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, paddingTop: 0, paddingBottom: 0 } }, page),
    )
    : <SafeAreaView style={f.screen} edges={['top']}>{page}</SafeAreaView>;
}

function HelpCard({
  icon,
  title,
  detail,
  action,
  onAction,
  onChoose,
}: {
  icon: 'medkit' | 'shield-checkmark';
  title: string;
  detail: string;
  action?: string;
  onAction: () => void;
  onChoose?: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}><Ionicons name={icon} size={22} color={colors.primary} /></View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.caption}>{detail}</Text>
        </View>
      </View>
      {action ? (
        <View style={styles.twoActions}>
          {onChoose && <NativeButton label="Выбрать" onPress={onChoose} style={styles.flex} />}
          <NativeButton label={action} onPress={onAction} style={styles.flex} primary />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  webCoordinates: { ...typography.body, fontSize: 20, lineHeight: 28, color: colors.text, textAlign: 'center', padding: 16, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.06)', fontVariant: ['tabular-nums'] },
  webAccuracy: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: 10 },
  content: { ...f.content, gap: spacing.md, ...(Platform.OS === 'web' ? { paddingHorizontal: 0 } : {}) },
  notice: { ...f.muted, color: colors.primary },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingVertical: spacing.sm },
  card: { ...f.glass, padding: spacing.lg, gap: spacing.md },
  emergency: { ...f.glass, padding: spacing.lg, backgroundColor: colors.liveGlow, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: f.glass.backgroundColor },
  iconEmergency: { backgroundColor: colors.live },
  cardTitle: { ...typography.screenTitle, ...f.sectionTitle },
  caption: { ...f.muted },
  twoActions: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm, marginTop: spacing.md },
  sectionTitle: { ...typography.screenTitle, ...f.sectionTitle },
  instruction: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.md, gap: spacing.sm },
  instructionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  instructionTitle: { ...typography.artistName, color: colors.text },
  instructionBody: { ...f.body },
});
