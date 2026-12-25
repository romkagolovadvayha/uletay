import { ios, webStyle } from '../theme/ios';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { getDefaultSidebarWidth } from '@react-navigation/elements';
import { NavigationProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openChatAction } from '../navigation/ChatReturn';
import { useAppData } from '../context/DataContext';
import { useIsDesktopWeb } from '../hooks/useIsDesktopWeb';
import {
  useHeadlinersInMoreTab,
  useMainTabContentFlags,
  useVisibleMainTabRoutes,
} from '../navigation/mainTabRoutes';
import {
  openAutographsMain,
  openHeadlinersMain,
  openMoreSection,
  openScheduleTabMain,
  resetAllNestedTabStacks,
} from '../navigation/scheduleNavigation';
import { RootTabParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { appFont, typography } from '../theme/typography';
import { webKeyboardActivationProps } from '../utils/webKeyboardActivation';
import { webControlProps } from '../utils/webControlProps';
import { parseDateTime } from '../utils/scheduleHelpers';
import { CountdownTimer } from './CountdownTimer';
import { DeferredIonicons } from './DeferredIonicons';

type ExtraItem = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  isActive: boolean;
  onPress: () => void;
};

type SidebarItemProps = {
  icon?: keyof typeof Ionicons.glyphMap;
  iconNode?: React.ReactNode;
  label: string;
  active: boolean;
  desktop: boolean;
  onPress: () => void;
};

function SidebarItem({ icon, iconNode, label, active, desktop, onPress }: SidebarItemProps) {
  const color = active ? colors.tabActive : colors.tabInactive;
  const outline = `${icon}-outline` as keyof typeof Ionicons.glyphMap;
  const displayIcon = !active && icon && outline in Ionicons.glyphMap ? outline : icon;

  return (
    <Pressable
      {...webControlProps()}
      {...webKeyboardActivationProps(onPress)}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [
        styles.item,
        desktop && styles.itemDesktop,
        active && styles.itemActive,
        desktop && active && styles.itemActiveDesktop,
        Platform.OS !== 'web' && pressed && styles.itemPressed,
      ]}
    >
      <View style={[styles.iconBox, desktop && styles.iconBoxDesktop, active && styles.iconBoxActive]}>
        {iconNode ?? <DeferredIonicons name={displayIcon ?? 'ellipse'} size={22} color={color} />}
      </View>
      <Text
        style={[styles.itemLabel, desktop && styles.itemLabelDesktop, active && styles.itemLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {desktop && active ? <View style={styles.itemActiveDot} /> : null}
    </Pressable>
  );
}

export function TabletSidebar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = useIsDesktopWeb();
  const { data } = useAppData();
  const mainTabRoutes = useVisibleMainTabRoutes();
  const headlinersInMore = useHeadlinersInMoreTab();
  const content = useMainTabContentFlags();
  const tabNavigation = navigation as unknown as NavigationProp<RootTabParamList>;

  const sidebarWidth = isDesktop ? 274 : getDefaultSidebarWidth({ width });
  const currentRoute = state.routes[state.index];
  const currentTabName = currentRoute.name as keyof RootTabParamList;
  const moreNestedRoute =
    currentTabName === 'MoreTab'
      ? (currentRoute.state?.routes[currentRoute.state.index ?? 0]?.name ??
        (currentRoute.params as { screen?: string } | undefined)?.screen)
      : null;

  const mainItems = useMemo(() => {
    const routes = state.routes.filter((route) =>
      mainTabRoutes.includes(route.name as keyof RootTabParamList),
    );
    const order = ['HomeTab', 'HeadlinersTab', 'MapTab', 'ScheduleTab'];
    return routes.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  }, [mainTabRoutes, state.routes]);

  const handleMainTabPress = (routeName: keyof RootTabParamList) => {
    if (routeName === 'ScheduleTab') {
      openScheduleTabMain(tabNavigation);
      return;
    }
    if (routeName === 'Autographs') {
      openAutographsMain(tabNavigation);
      return;
    }
    if (routeName === 'HeadlinersTab') {
      openHeadlinersMain(tabNavigation);
      return;
    }
    if (routeName === 'MoreTab') {
      return;
    }
    if (routeName === 'ChatTab') {
      const action = openChatAction(state);
      if (action) navigation.dispatch(action);
      return;
    }
    resetAllNestedTabStacks(tabNavigation);
    tabNavigation.navigate(routeName);
  };

  const extraItems: ExtraItem[] = [
    {
      key: 'favorites',
      icon: 'heart',
      label: 'Моё избранное',
      isActive: currentTabName === 'FavoritesTab',
      onPress: () => tabNavigation.navigate('FavoritesTab'),
    },
    {
      key: 'chat',
      icon: 'chatbubbles',
      label: 'Общий чат',
      isActive: currentTabName === 'ChatTab',
      onPress: () => handleMainTabPress('ChatTab'),
    },
    {
      key: 'notifications',
      icon: 'notifications',
      label: 'Уведомления',
      isActive: false,
      onPress: () => tabNavigation.navigate('HomeTab', { notifications: true }),
    },
    {
      key: 'help',
      icon: 'medical',
      label: 'Экстренная помощь',
      isActive: currentTabName === 'HelpTab',
      onPress: () => tabNavigation.navigate('HelpTab'),
    },
    ...(headlinersInMore
      ? [
          {
            key: 'headliners',
            icon: 'people' as const,
            label: 'Хэдлайнеры',
            isActive: moreNestedRoute === 'HeadlinersMain' || moreNestedRoute === 'HeadlinerDetail',
            onPress: () => openHeadlinersMain(tabNavigation),
          },
        ]
      : []),
    ...(content.hasAutographs
      ? [
          {
            key: 'autographs',
            icon: 'ticket' as const,
            label: 'Автографы',
            isActive: currentTabName === 'Autographs',
            onPress: () => openAutographsMain(tabNavigation),
          },
        ]
      : []),
    {
      key: 'food-court',
      icon: 'restaurant',
      label: 'Еда и напитки',
      isActive: moreNestedRoute === 'FoodCourtMain' || moreNestedRoute === 'FoodCourtDetail',
      onPress: () => openMoreSection(tabNavigation, { screen: 'FoodCourtMain' }),
    },
    {
      key: 'rules',
      icon: 'document-text',
      label: 'Правила и быт',
      isActive: moreNestedRoute === 'FestivalRules',
      onPress: () => openMoreSection(tabNavigation, { screen: 'FestivalRules' }),
    },
    {
      key: 'packing',
      icon: 'bag-handle',
      label: 'Собраться',
      isActive: moreNestedRoute === 'PackingList',
      onPress: () => openMoreSection(tabNavigation, { screen: 'PackingList' }),
    },
    {
      key: 'directions',
      icon: 'navigate',
      label: 'Как добраться',
      isActive: false,
      onPress: () => tabNavigation.navigate('MapTab', { directions: true }),
    },
    {
      key: 'wishes',
      icon: 'sparkles',
      label: 'Кого ждёте?',
      isActive: moreNestedRoute === 'ArtistWishes',
      onPress: () => openMoreSection(tabNavigation, { screen: 'ArtistWishes' }),
    },
    {
      key: 'quiz',
      icon: 'game-controller',
      label: 'Знаток Улетай',
      isActive: moreNestedRoute === 'UletayQuiz',
      onPress: () => openMoreSection(tabNavigation, { screen: 'UletayQuiz' }),
    },
    {
      key: 'settings',
      icon: 'settings',
      label: 'Настройки',
      isActive: moreNestedRoute === 'Settings' || moreNestedRoute === 'Legal',
      onPress: () => openMoreSection(tabNavigation, { screen: 'Settings' }),
    },
  ];

  const tabIcons: Record<keyof RootTabParamList, keyof typeof Ionicons.glyphMap> = {
    HomeTab: 'home',
    ChatTab: 'chatbubbles',
    MapTab: 'map',
    HelpTab: 'medical',
    ScheduleTab: 'calendar',
    Autographs: 'ticket',
    FavoritesTab: 'star',
    PlaylistTab: 'radio',
    HeadlinersTab: 'mic',
    MoreTab: 'grid',
  };
  const festivalStart = useMemo(
    () => parseDateTime(data.festival.startDate, '12:00'),
    [data.festival.startDate],
  );

  return (
    <View
      style={[
        styles.sidebar,
        isDesktop && styles.sidebarDesktop,
        {
          width: sidebarWidth,
          paddingTop: insets.top + (isDesktop ? 27 : spacing.lg),
          paddingBottom: insets.bottom + (isDesktop ? 20 : spacing.lg),
          paddingLeft: insets.left + (isDesktop ? 20 : spacing.lg),
          paddingRight: isDesktop ? 20 : spacing.lg,
        },
      ]}
    >
      {!isDesktop ? (
        <View style={styles.brand}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>УЛЕТАЙ</Text>
          </View>
          <Text style={styles.brandSubtitle}>Фестиваль</Text>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isDesktop ? <Text style={styles.sectionLabel}>НАВИГАЦИЯ</Text> : null}
        <View style={styles.section}>
          {mainItems.map((route) => {
            const { options } = descriptors[route.key];
            const routeName = route.name as keyof RootTabParamList;
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : (options.title ?? route.name);
            const active = currentTabName === routeName;

            return (
              <SidebarItem
                key={route.key}
                icon={tabIcons[routeName]}
                label={label}
                active={active}
                desktop={isDesktop}
                onPress={() => handleMainTabPress(routeName)}
              />
            );
          })}
        </View>

        <View style={[styles.divider, isDesktop && styles.dividerDesktop]} />
        {isDesktop ? <Text style={styles.sectionLabel}>ФЕСТИВАЛЬ</Text> : null}
        <View style={styles.section}>
          {extraItems.map((item) => (
            <SidebarItem
              key={item.key}
              icon={item.icon}
              label={item.label}
              active={item.isActive}
              desktop={isDesktop}
              onPress={item.onPress}
            />
          ))}
        </View>
      </ScrollView>

      {isDesktop ? (
        <View style={styles.sidebarCountdown}>
          <CountdownTimer
            showLiveBadge={currentTabName !== 'HomeTab'}
            targetDate={festivalStart}
            festivalStartDate={data.festival.startDate}
            festivalEndDate={data.festival.endDate}
            performances={data.schedule}
            compact
          />
        </View>
      ) : null}

      {isDesktop ? (
        <View style={styles.sidebarFooter}>
          <Text style={styles.sidebarFooterText}>МУЗЫКА · ЛЮДИ · СВОБОДА</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    backgroundColor: colors.background,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.borderStrong,
    ...webStyle({ backgroundColor: colors.surface }),
  },
  sidebarDesktop: {
    backgroundColor: '#0F110F',
    borderRightColor: '#2B2E28',
    boxShadow: '18px 0 60px rgba(0,0,0,0.28)',
    ...ios.glass,
    ...webStyle({ borderTopWidth: 0, borderLeftWidth: 0, borderBottomWidth: 0, boxShadow: undefined }),
  } as ViewStyle,
  brand: { marginBottom: spacing.xxl, paddingHorizontal: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandTitle: { ...typography.logoMain, color: colors.primary, fontSize: 28, lineHeight: 32 },
  brandSubtitle: { ...typography.logoTagline, color: colors.textSecondary, marginTop: spacing.xs },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 18 },
  sectionLabel: {
    ...appFont('semiBold'),
    color: '#686D64',
    fontSize: 8,
    letterSpacing: 1.6,
    marginLeft: 9,
    marginBottom: 9,
    ...webStyle({
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0,
      color: colors.textMuted,
      marginBottom: 12,
    }),
  },
  section: { gap: spacing.xs },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
    marginVertical: spacing.lg,
    marginHorizontal: spacing.sm,
  },
  dividerDesktop: {
    backgroundColor: '#2A2D27',
    marginVertical: 18,
    marginHorizontal: 7,
    ...webStyle({ backgroundColor: colors.border }),
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
  itemDesktop: {
    minHeight: 46,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 11,
    gap: 10,
    ...webStyle({ minHeight: 52, borderRadius: 20, paddingHorizontal: 12, gap: 12 }),
  },
  itemActive: { backgroundColor: colors.surfaceMuted },
  itemActiveDesktop: {
    backgroundColor: 'rgba(255,193,7,0.09)',
    ...webStyle({ backgroundColor: 'rgba(255,255,255,0.09)' }),
  },
  itemPressed: { opacity: 0.82 },
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  iconBoxDesktop: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.025)',
    ...webStyle({ width: 28, height: 28, backgroundColor: undefined }),
  },
  iconBoxActive: {
    backgroundColor: 'rgba(255,193,7,0.08)',
    ...webStyle({ backgroundColor: undefined }),
  },
  itemLabel: {
    ...typography.body,
    ...appFont('medium'),
    color: colors.tabInactive,
    fontSize: 15,
    flex: 1,
  },
  itemLabelDesktop: {
    color: '#AEB3A8',
    fontSize: 12,
    letterSpacing: 0.1,
    ...webStyle({ fontSize: 15, lineHeight: 20, letterSpacing: 0, color: colors.textSecondary }),
  },
  itemLabelActive: { ...appFont('semiBold'), color: colors.text },
  itemActiveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 3,
    backgroundColor: colors.primary,
    boxShadow: `0 0 9px ${colors.primary}`,
    ...webStyle({ display: 'none' }),
  },
  sidebarCountdown: {
    paddingTop: 14,
    paddingBottom: 14,
    paddingHorizontal: 3,
    borderTopWidth: 1,
    borderTopColor: '#2A2D27',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2D27',
    ...webStyle({ borderTopColor: colors.border, borderBottomColor: colors.border }),
  },
  sidebarFooter: { alignItems: 'center', marginTop: 17, paddingHorizontal: 7 },
  sidebarFooterText: {
    ...appFont('semiBold'),
    color: '#5E635A',
    fontSize: 8,
    letterSpacing: 1.1,
    textAlign: 'center',
    ...webStyle({ fontSize: 10, lineHeight: 14, letterSpacing: 0, color: colors.textMuted }),
  },
});
