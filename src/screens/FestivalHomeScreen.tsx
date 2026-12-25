import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { HomeShortcuts } from '../components/HomeShortcuts';
import { FestivalMemories } from '../components/FestivalMemories';
import { useFestivalNews, type FestivalNews } from '../hooks/useFestivalNews';
import { useFestivalHome, useFestivalHomeHero, type HomeNavigation } from '../hooks/useFestivalHome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useCommunityAuth } from '../context/CommunityAuthContext';
import type { HomeEventActions } from './FestivalHomeProgram';
import { FestivalEventCard } from '../components/FestivalEventCard';
import { useIsTablet } from '../hooks/useIsTablet';
import { NativeArtistCard } from '../components/festival-native/native-artist-card';
import { NativeHeroVideo as HeroVideo } from '../components/festival-native/native-hero-video';
import { NativeButton, NativeIconButton } from '../components/festival-native/native-controls';
import { LiquidDialog } from '../components/LiquidDialog';
import { MotionPressable } from '../components/MotionPressable';
import { useFestivalHomeWeather } from '../hooks/useFestivalHomeWeather';
import { formatTemperature, weatherDescription } from '../../shared/festival-weather';
import type { FestivalHomeModel } from './festivalHomeModel';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { appFont } from '../theme/typography';
import { CountdownTimer } from '../components/CountdownTimer';
import {
  getHomeTemperatureStyle,
  getHomeHeroTitleSize,
  getHomeHeroMinHeight,
  getHomeFeaturedLayout,
  homeHero,
} from '../theme/homeHero';

function HomeHeroCopy({
  model,
  mobile,
  width,
  titleSize,
  favoriteKeys,
  eventActions,
  onSchedule,
  onLineup,
  news,
}: {
  news: FestivalNews;
  model: FestivalHomeModel;
  mobile: boolean;
  width: number;
  titleSize: number;
  favoriteKeys: string[];
  eventActions: HomeEventActions;
  onSchedule: (view: 'schedule' | 'plan' | 'now') => void;
  onLineup: () => void;
}) {
  const { program, finished, intro, titleParts, eyebrow, countdown } = useFestivalHomeHero(model, favoriteKeys);
  const title = titleParts.join('');
  const lines = intro ? [intro, title] : [title];
  return (
    <>
      <Text style={styles.location}>{eyebrow}</Text>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={lines.join(' ')}
        style={[styles.titleGroup, { width: mobile ? width : '100%' }]}
      >
        {lines.map((line) => (
          <Text
            key={line}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[
              styles.title,
              {
                fontSize: titleSize,
                lineHeight: titleSize * homeHero.title.lineHeight,
                letterSpacing: titleSize * homeHero.title.letterSpacing,
              },
            ]}
          >
            {line}
          </Text>
        ))}
      </View>
      {finished ? <FestivalMemories/> : program ? (
        <>
          {program.length ? (
            <View style={styles.program}>
              {program.map(({ key, ...event }) => (
                <FestivalEventCard
                  key={key}
                  {...event}
                  home
                  onPress={() => eventActions.open(event)}
                  onToggleFavorite={() => eventActions.toggle(event)}
                />
              ))}
            </View>
          ) : null}
          <View style={[styles.action, styles.programLinks]}>
            <NativeButton
              label="Расписание"
              primary
              onPress={() => onSchedule('schedule')}
              style={styles.programButton}
              labelStyle={styles.programButtonLabel}
            />
            <NativeButton
              label="Мой план"
              onPress={() => onSchedule('plan')}
              style={[styles.programButton, styles.planButton]}
              labelStyle={styles.programButtonLabel}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.countdown}>
            <CountdownTimer {...countdown} />
          </View>
          <View style={styles.action}>
            <NativeButton
              label="Кто приедет?"
              primary
              onPress={onLineup}
              style={styles.actionButton}
              labelStyle={styles.actionLabel}
            />
          </View>
        </>
      )}
      {!finished && <HomeShortcuts live={!!program} news={news}/>}
    </>
  );
}

export function FestivalHomeScreen({ navigation }: { navigation: HomeNavigation }) {
  const { session } = useCommunityAuth();
  const {
    model, headliners, focused, favorites, chatUnread, linkTo, onAction,
    eventActions, openNotifications, onNotificationsClosed,
  } = useFestivalHome(navigation, session?.user?.id);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null),
    { width, height } = viewport || window;
  const isTablet = useIsTablet(),
    mobile = !isTablet,
    navHeight = isTablet ? 0 : NATIVE_NAV_HEIGHT,
    titleSize = getHomeHeroTitleSize(
      width,
      mobile ? Math.min(window.width, window.height) : window.width,
    );
  const heroMinHeight = getHomeHeroMinHeight(titleSize, mobile, insets.top, insets.bottom, navHeight),
    featured = getHomeFeaturedLayout(window.width, width, mobile),
    featuredTitleSize = Math.max(30, Math.min(44, window.width * 0.04));
  const artists = useMemo(
    () => model.artists.flatMap(({ id }) => {
      const artist = headliners.find((item) => item.id === id);
      return artist ? [artist] : [];
    }),
    [model.artists, headliners],
  );
  const { weather, weatherError } = useFestivalHomeWeather(focused);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const news = useFestivalNews(focused);
  const { items: rows, seen, unread, markRead } = news;
  const [notifications, setNotifications] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const closeNotifications = () => {
    setNotifications(false);
    if (openNotifications) onNotificationsClosed();
  };
  const kind = weather ? weatherDescription(weather.code, weather.isDay) : null;
  const icon =
    kind?.kind === 'clear'
      ? 'sunny'
      : kind?.kind === 'snow'
        ? 'snow'
        : kind?.kind === 'thunder'
          ? 'thunderstorm'
          : ['rain', 'drizzle', 'sleet'].includes(kind?.kind || '')
            ? 'rainy'
            : 'cloudy';
  const openLineup = (search?: boolean) =>
    onAction({ type: 'lineup', year: model.festival.year, search });
  return (
    <View
      style={f.screen}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0)
          setViewport((current) =>
            current?.width === layout.width && current.height === layout.height
              ? current
              : { width: layout.width, height: layout.height },
          );
      }}
    >
      <FlatList
        key={featured.columns}
        data={artists}
        keyExtractor={(item) => item.id}
        numColumns={featured.columns}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: navHeight + insets.bottom + 24 }}
        columnWrapperStyle={{
          gap: featured.gap,
          paddingHorizontal: featured.inset,
          marginBottom: featured.gap,
        }}
        removeClippedSubviews={false}
        onScroll={(e) => {
          const visible = e.nativeEvent.contentOffset.y < height;
          if (visible !== heroVisible) setHeroVisible(visible);
        }}
        scrollEventThrottle={200}
        ListHeaderComponent={
          <>
            <View style={{ minHeight: Math.max(height, heroMinHeight) }}>
              <HeroVideo focused={focused} visible={heroVisible} />
              <LinearGradient
                colors={homeHero.overlay}
                locations={[0, 0.45, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={[
                  styles.top,
                  {
                    paddingTop: insets.top + (mobile ? 16 : 18),
                    paddingBottom: mobile ? 16 : 18,
                    paddingHorizontal: mobile ? 16 : 22,
                  },
                ]}
              >
                <MotionPressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    weather
                      ? `Погода: ${formatTemperature(weather.temperature)}, ${kind?.label}`
                      : 'Погода на фестивале'
                  }
                  onPress={() => setWeatherOpen(true)}
                  style={[styles.weather, !mobile && { minHeight: 46 }]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.temperature, getHomeTemperatureStyle(width)]}
                  >
                    {weather ? formatTemperature(weather.temperature) : '—°'}
                  </Text>
                  <Ionicons name={icon} size={30} color={icon === 'sunny' ? '#ffda00' : '#dde7f3'} />
                </MotionPressable>
                <View style={{ flexDirection: 'row', gap: 7 }}>
                  <View>
                    <NativeIconButton
                      name="chatbubble-ellipses-outline"
                      label={chatUnread ? `Чат, непрочитанных сообщений ${chatUnread}` : 'Чат'}
                      onPress={() => onAction({ type: 'chat' })}
                    />
                    {chatUnread ? (
                      <View
                        pointerEvents="none"
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={styles.chatBadge}
                      >
                        <Text style={styles.chatBadgeText}>{chatUnread > 9 ? '9+' : chatUnread}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View>
                    <NativeIconButton
                      name="notifications-outline"
                      label={unread ? 'Уведомления, непрочитанных ' + unread : 'Уведомления'}
                      onPress={() => setNotifications(true)}
                    />
                    {!!unread && (
                      <View pointerEvents="none" style={styles.chatBadge}>
                        <Text style={styles.chatBadgeText}>{unread > 9 ? '9+' : unread}</Text>
                      </View>
                    )}
                  </View>
                  <NativeIconButton
                    name="search-outline"
                    label="Поиск артистов"
                    onPress={() => openLineup(true)}
                  />
                </View>
              </View>
              <View
                style={[
                  styles.heroCopy,
                  {
                    paddingHorizontal: mobile
                      ? homeHero.copy.horizontal
                      : homeHero.copy.desktopHorizontal,
                    paddingTop: mobile ? homeHero.copy.top : homeHero.copy.desktopTop,
                    paddingBottom:
                      (mobile ? homeHero.copy.bottom : homeHero.copy.desktopBottom) +
                      navHeight +
                      insets.bottom,
                  },
                ]}
              >
                <HomeHeroCopy
                  news={news}
                  model={model}
                  mobile={mobile}
                  width={width}
                  titleSize={titleSize}
                  favoriteKeys={favorites.favorites}
                  eventActions={eventActions}
                  onLineup={() => openLineup()}
                  onSchedule={(view) => onAction({ type: 'schedule', view })}
                />
              </View>
            </View>
            <View
              style={[
                f.header,
                {
                  paddingHorizontal: featured.inset,
                  paddingTop: mobile ? 24 : 28,
                  paddingBottom: mobile ? 14 : 22,
                  gap: mobile ? 10 : 16,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text
                  accessibilityRole="header"
                  style={[
                    f.display,
                    {
                      fontSize: featuredTitleSize,
                      lineHeight: featuredTitleSize * 1.02,
                      letterSpacing: -featuredTitleSize * 0.025,
                    },
                  ]}
                >
                  Хедлайнеры
                </Text>
              </View>
              <NativeButton
                label="Все артисты"
                style={styles.featuredButton}
                labelStyle={styles.featuredButtonLabel}
                onPress={() =>
                  navigation.navigate('HeadlinersTab', {
                    screen: 'HeadlinersMain',
                    params: { year: String(model.lineupYear) },
                  })
                }
              />
            </View>
          </>
        }
        renderItem={({ item }) => (
          <NativeArtistCard
            home
            artist={item}
            width={featured.cardWidth}
            saved={favorites.isArtistFavorite(item.id)}
            onSave={() => favorites.toggleArtistFavorite(item.id)}
            onOpen={() => onAction({ type: 'artist', id: item.id })}
          />
        )}
      />
      <LiquidDialog
        variant="sheet"
        open={weatherOpen}
        onClose={() => setWeatherOpen(false)}
        title="Погода на фестивале"
      >
        <Text style={f.body}>
          {weather
            ? `${kind?.label}, ${formatTemperature(weather.temperature)}. Ощущается как ${formatTemperature(weather.feelsLike)}. Ветер ${weather.wind} м/с.`
            : weatherError
              ? 'Погода пока недоступна. Попробуй позже.'
              : 'Получаем прогноз…'}
        </Text>
        {weather ? (
          <Text style={f.muted}>
            {weather.stale ? 'Последние доступные данные · ' : ''}
            {new Date(weather.observedAt).toLocaleString('ru-RU')}
          </Text>
        ) : null}
      </LiquidDialog>
      <LiquidDialog
        variant="sheet"
        open={focused && (notifications || !!openNotifications)}
        onClose={closeNotifications}
        title="Уведомления"
      >
        {news.error && <NativeButton label="Не удалось обновить · Повторить" onPress={news.retry}/>}
        {unread>0 && <NativeButton label="Отметить всё прочитанным" onPress={()=>markRead(rows.map(item=>item.id))}/>}
        {rows.length ? (
          rows.map((row) => (
            <MotionPressable
              accessibilityRole="button"
              key={row.id}
              onPress={() => {
                markRead([row.id]);
                closeNotifications();
                linkTo(row.url);
              }}
              style={[f.glass, { padding: 16, gap: 6 }]}
            >
              <Text style={[f.body, appFont('bold'),row.id.startsWith('plan-') && {color:'#ffda00'}]}>{seen.has(row.id)?'':'● '}{row.title}</Text>
              <Text style={f.muted}>{row.body}</Text>
              <Text style={[f.muted, { fontSize: 10 }]}>
                {new Date(row.createdAt).toLocaleDateString('ru-RU')}
              </Text>
            </MotionPressable>
          ))
        ) : (
          <Text style={f.muted}>{news.loading?'Загружаем уведомления…':news.error?'Нет сохранённых уведомлений':'Здесь будут новости фестиваля и объявления артистов.'}</Text>
        )}
      </LiquidDialog>
    </View>
  );
}
const styles = StyleSheet.create({
  top: {
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chatBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    minHeight: 19,
    paddingHorizontal: 3,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#2b0f20',
    backgroundColor: '#ffda00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadgeText: { ...appFont('bold'), fontSize: 10, lineHeight: 14, color: '#211500' },
  program: { width: '100%', maxWidth: 460, gap: 8, marginTop: 16 },
  programLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  programButton: { minHeight: 50, paddingHorizontal: 16 },
  planButton: {
    backgroundColor: 'rgba(27,12,22,.78)',
    borderColor: 'rgba(255,255,255,.17)',
    borderWidth: 1,
  },
  programButtonLabel: { fontSize: 14, lineHeight: 21 },
  weather: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingRight: 4,
  },
  temperature: {
    flexShrink: 1,
    ...appFont('bold'),
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },
  heroCopy: { flexGrow: 1, justifyContent: 'space-evenly', alignItems: 'center' },
  location: {
    ...appFont('bold'),
    ...homeHero.textShadow,
    includeFontPadding: false,
    textAlign: 'center',
    color: '#ffda00',
    fontSize: homeHero.eyebrow.size,
    lineHeight: homeHero.eyebrow.lineHeight,
    letterSpacing: homeHero.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  titleGroup: { marginTop: homeHero.title.top },
  title: {
    ...homeHero.textShadow,
    includeFontPadding: false,
    fontFamily: 'FestivalDisplay',
    textTransform: 'uppercase',
    textAlign: 'center',
    color: '#fff',
    width: '100%',
  },
  countdown: { width: '100%', maxWidth: homeHero.countdown.maxWidth, marginTop: homeHero.countdown.top },
  action: { alignItems: 'center', marginTop: homeHero.action.top },
  actionButton: {
    minHeight: homeHero.action.height,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#ffda00',
  },
  actionLabel: {
    includeFontPadding: false,
    fontSize: homeHero.action.labelSize,
    lineHeight: homeHero.action.labelLineHeight,
  },
  featuredButton: {
    minHeight: 44,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,.17)',
    backgroundColor: 'rgba(10,5,9,.26)',
  },
  featuredButtonLabel: { includeFontPadding: false, fontSize: 14, lineHeight: 21.7 },
});
