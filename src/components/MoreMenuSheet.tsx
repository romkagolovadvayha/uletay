import type { Ionicons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { nativeApplicationVersion } from 'expo-application';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { version } from '../../package.json';
import { FESTIVAL_WEBSITE, PRIVACY_POLICY_URL } from '../constants/legal';
import { useMoreMenu } from '../context/MoreMenuContext';
import { useChatUnread } from '../hooks/useChatUnread';
import { useIsTablet } from '../hooks/useIsTablet';
import { openChatAction } from '../navigation/ChatReturn';
import { openMoreSection } from '../navigation/scheduleNavigation';
import type { RootTabParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import { openExternalUrl } from '../utils/openExternalUrl';
import { DeferredIonicons } from './DeferredIonicons';
import { LiquidDialog } from './LiquidDialog';
import { MotionPressable } from './MotionPressable';

type MenuItem = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  emergency?: boolean;
  external?: boolean;
  unread?: number;
};

function MenuGroup({ title, items }: { title?: string; items: MenuItem[] }) {
  return (
    <View style={styles.section}>
      {title && (
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
      )}
      <View style={styles.group}>
        {items.map(({ label, icon, emergency, external, unread, onPress }, index) => (
          <MotionPressable
            key={label}
            accessibilityRole={external ? 'link' : 'button'}
            accessibilityLabel={unread ? label + ', непрочитанных сообщений ' + unread : label}
            onPress={onPress}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.icon, emergency && styles.emergencyIcon]}>
              <DeferredIonicons name={icon} size={19} color={emergency ? '#ffaaa5' : colors.primary} />
            </View>
            <View style={[styles.line, index > 0 && styles.separator]}>
              <Text style={[styles.label, emergency && styles.emergencyLabel]}>{label}</Text>
              {!!unread && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              )}
              <DeferredIonicons
                name={external ? 'open-outline' : 'chevron-forward'}
                size={16}
                color={colors.textMuted}
              />
            </View>
          </MotionPressable>
        ))}
      </View>
    </View>
  );
}

function AppInfo() {
  return (
    <View style={styles.groups}>
      <View style={styles.identity}>
        <Image source={require('../../assets/favicon.png')} style={styles.appIcon} />
        <View style={styles.copy}>
          <Text style={styles.appName}>Улетай</Text>
          <Text style={styles.version}>Версия {nativeApplicationVersion || version}</Text>
        </View>
      </View>
      <Text style={styles.description}>
        Путеводитель по фестивалю «Улетай». Сохраняй любимых артистов, планируй выступления и находи
        нужные места на карте.
      </Text>
      <MenuGroup
        items={[
          {
            icon: 'globe-outline',
            label: 'Сайт фестиваля',
            external: true,
            onPress: () => openExternalUrl(FESTIVAL_WEBSITE),
          },
          {
            icon: 'shield-checkmark-outline',
            label: 'Политика конфиденциальности',
            external: true,
            onPress: () => openExternalUrl(PRIVACY_POLICY_URL),
          },
        ]}
      />
    </View>
  );
}

export function MoreMenuSheet() {
  const isTablet = useIsTablet();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const { visible, close } = useMoreMenu();
  const [about, setAbout] = useState(false);
  const unread = useChatUnread(visible && !isTablet);
  if (isTablet) return null;

  function dismiss() {
    setAbout(false);
    close();
  }

  function go(navigate: () => void) {
    return () => {
      dismiss();
      navigate();
    };
  }

  function openChat() {
    const action = openChatAction(navigation.getState());
    if (action) navigation.dispatch(action);
  }

  return (
    <LiquidDialog
      open={visible}
      onClose={dismiss}
      onBack={about ? () => setAbout(false) : undefined}
      title={about ? 'О приложении' : 'Ещё'}
      variant="sheet"
    >
      {about ? (
        <AppInfo />
      ) : (
        <View style={styles.groups}>
          <MenuGroup
            title="Личное"
            items={[
              {
                icon: 'heart-outline',
                label: 'Моё избранное',
                onPress: go(() => navigation.navigate('FavoritesTab')),
              },
              { icon: 'chatbubbles-outline', label: 'Общий чат', unread, onPress: go(openChat) },
              {
                icon: 'notifications-outline',
                label: 'Уведомления',
                onPress: go(() => navigation.navigate('HomeTab', { notifications: true })),
              },
            ]}
          />
          <MenuGroup
            title="На фестивале"
            items={[
              {
                icon: 'medical-outline',
                label: 'Экстренная помощь',
                emergency: true,
                onPress: go(() => navigation.navigate('HelpTab')),
              },
              {
                icon: 'restaurant-outline',
                label: 'Еда и напитки',
                onPress: go(() => openMoreSection(navigation, { screen: 'FoodCourtMain' })),
              },
              {
                icon: 'document-text-outline',
                label: 'Правила и быт',
                onPress: go(() => openMoreSection(navigation, { screen: 'FestivalRules' })),
              },
              {
                icon: 'bag-handle-outline',
                label: 'Собраться',
                onPress: go(() => openMoreSection(navigation, { screen: 'PackingList' })),
              },
              {
                icon: 'navigate-outline',
                label: 'Как добраться',
                onPress: go(() => navigation.navigate('MapTab', { directions: true })),
              },
            ]}
          />
          <MenuGroup
            title="Развлечения"
            items={[
              {
                icon: 'sparkles-outline',
                label: 'Кого ждёте?',
                onPress: go(() => openMoreSection(navigation, { screen: 'ArtistWishes' })),
              },
              {
                icon: 'game-controller-outline',
                label: 'Знаток Улетай',
                onPress: go(() => openMoreSection(navigation, { screen: 'UletayQuiz' })),
              },
            ]}
          />
          <MenuGroup
            title="Приложение"
            items={[
              {
                icon: 'settings-outline',
                label: 'Настройки',
                onPress: go(() => openMoreSection(navigation, { screen: 'Settings' })),
              },
              {
                icon: 'information-circle-outline',
                label: 'О приложении',
                onPress: () => setAbout(true),
              },
            ]}
          />
        </View>
      )}
    </LiquidDialog>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 18 },
  section: { gap: 7 },
  heading: {
    ...appFont('bold'),
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    paddingHorizontal: 8,
  },
  group: { backgroundColor: 'rgba(255,255,255,.055)', borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 12 },
  badge: {
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
  },
  badgeText: { ...appFont('bold'), color: colors.primaryText, fontSize: 11, lineHeight: 16 },
  pressed: { backgroundColor: 'rgba(255,255,255,.06)' },
  line: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 14,
    paddingVertical: 9,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,.09)' },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: 'rgba(255,218,0,.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyIcon: { backgroundColor: 'rgba(255,69,58,.18)' },
  emergencyLabel: { ...appFont('semiBold'), color: '#ffbfbb' },
  label: {
    ...appFont('medium'),
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 6 },
  appIcon: { width: 48, height: 48, borderRadius: 11 },
  copy: { flex: 1, gap: 2 },
  appName: { ...appFont('bold'), color: colors.text, fontSize: 20, lineHeight: 26 },
  version: { ...appFont('regular'), color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  description: {
    ...appFont('regular'),
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 6,
  },
});
