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
import { NativeButton, NativeHeading } from '../components/festival-native/native-controls';
import { useAppData } from '../context/DataContext';
import { useUserLocation } from '../hooks/useUserLocation';
import type { RootTabParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { festivalNative as f } from '../theme/native-festival';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { formatDistance, haversineMeters } from '../utils/map/geo';
import { nearestPois, poiCoordinate } from '../utils/map/poiData';

type Navigation = BottomTabNavigationProp<RootTabParamList, 'HelpTab'>;
type Props = { navigation: Navigation };

const OFFLINE_INSTRUCTIONS = [
  {
    title: 'Если стало плохо',
    body: 'Не оставайтесь один. Обратитесь к сотруднику фестиваля или идите к медпункту. При угрозе жизни звоните 112.',
  },
  {
    title: 'Потерялся человек или ребёнок',
    body: 'Оставайтесь у заметного объекта, сообщите охране имя, приметы и последнее место встречи. Не публикуйте персональные данные в открытых чатах.',
  },
  {
    title: 'Потерянные вещи',
    body: 'Обратитесь к охране или организатору. Назовите место и примерное время потери, опишите вещь без раскрытия её уникальных признаков.',
  },
];

export function HelpScreen({ navigation }: Props) {
  const { data } = useAppData();
  const insets = useSafeAreaInsets();
  const { location, status, requestPermission } = useUserLocation(false);
  const [coordinatesVisible, setCoordinatesVisible] = useState(false);
  const [openInstruction, setOpenInstruction] = useState<number | null>(0);
  const origin = location ?? data.festivalMap?.center;

  const nearestMedical = useMemo(
    () => origin ? nearestPois(data.mapPois, 'medical', origin, 1)[0] : undefined,
    [data.mapPois, origin],
  );
  const nearestSecurity = useMemo(
    () => origin ? nearestPois(data.mapPois, 'security', origin, 1)[0] : undefined,
    [data.mapPois, origin],
  );
  const landmark = useMemo(() => {
    if (!location) return null;
    const candidates = (data.mapPois?.features ?? []).filter((poi) =>
      ['stage', 'entrance', 'info', 'medical', 'security'].includes(poi.properties.category),
    );
    return [...candidates].sort(
      (a, b) =>
        haversineMeters(location, poiCoordinate(a)) -
        haversineMeters(location, poiCoordinate(b)),
    )[0] ?? null;
  }, [data.mapPois, location]);

  const coordinatesText = location
    ? `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`
    : null;

  const openRoute = (poi: typeof nearestMedical) => {
    if (!poi) return;
    navigation.navigate('MapTab', { poiId: poi.properties.id, routeTo: true });
  };

  const page = <>
      {Platform.OS === 'web' ? createElement('header', { className: 'fest-heading' },
        createElement('div', null, createElement('div', { className: 'fest-eyebrow' }, 'Работает без интернета'), createElement('h1', { id: 'festival-help-title' }, 'Экстренная помощь')),
      ) : <NativeHeading title="Экстренная помощь" kicker="Работает без интернета" />}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: f.content.paddingBottom + insets.bottom }]}>
          <Text style={styles.lead}>
            {Platform.OS === 'web'
              ? `Быстрые действия, маршруты к медпункту и охране на фестивале ${data.festival.name} ${data.festival.year}.`
              : `Быстрые действия, маршруты к медпункту и охране, а также официальные контакты организатора ${data.festival.name} ${data.festival.year}.`}
          </Text>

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

        <HelpCard
          icon="medkit"
          title="Медпункт"
          detail={nearestMedical ? nearestMedical.properties.name : 'Точка пока не указана на карте'}
          action={nearestMedical ? 'Маршрут до ближайшего' : undefined}
          onAction={() => openRoute(nearestMedical)}
        />
        <HelpCard
          icon="shield-checkmark"
          title="Охрана"
          detail={nearestSecurity ? nearestSecurity.properties.name : 'Обратитесь к ближайшему сотруднику фестиваля'}
          action={nearestSecurity ? 'Маршрут до ближайшей' : undefined}
          onAction={() => openRoute(nearestSecurity)}
        />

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
              label="Отправить"
              disabled={!coordinatesText}
              onPress={() => void Share.share({ message: `Мои координаты на фестивале «Улетай»: ${coordinatesText}` })}
              style={styles.flex}
            />
          </View>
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

      <LiquidDialog open={coordinatesVisible} onClose={() => setCoordinatesVisible(false)}
        title="Мои координаты" description="Сообщите эти координаты сотруднику фестиваля."
        actions={[{ label: 'Готово', tone: 'primary', onPress: () => setCoordinatesVisible(false) }]}>
        <Text selectable style={styles.webCoordinates}>{coordinatesText}</Text>
        {location?.accuracy != null ? <Text style={styles.webAccuracy}>Точность около {formatDistance(location.accuracy)}</Text> : null}
      </LiquidDialog>
    </>;
  return Platform.OS === 'web'
    ? createElement('section', { className: 'fest-screen', 'aria-labelledby': 'festival-help-title', style: { display: 'flex', flexDirection: 'column', overflow: 'hidden' } },
      createElement('div', { className: 'fest-inner', style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, paddingBottom: 0 } }, page),
    )
    : <SafeAreaView style={f.screen} edges={['top']}>{page}</SafeAreaView>;
}

function HelpCard({
  icon,
  title,
  detail,
  action,
  onAction,
}: {
  icon: 'medkit' | 'shield-checkmark';
  title: string;
  detail: string;
  action?: string;
  onAction: () => void;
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
        <NativeButton label={action} onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  webCoordinates: { fontSize: 20, lineHeight: 28, color: colors.text, textAlign: 'center', padding: 16, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.06)', fontVariant: ['tabular-nums'] },
  webAccuracy: { fontSize: 13, lineHeight: 18, color: colors.textSecondary, textAlign: 'center', marginTop: 10 },
  content: { ...f.content, gap: spacing.md, ...(Platform.OS === 'web' ? { paddingHorizontal: 0 } : {}) },
  lead: { ...f.muted, marginBottom: spacing.xs },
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
