import { NavigationProp } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  HEADLINER_TOP_TRACKS_PREVIEW,
  HeadlinerTeaserCard,
  HeadlinerTopTracksPreview,
} from '../components/HeadlinerTeaserCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { AutographHeroCard } from '../components/LiveArtistCard';
import { FavoriteBurst } from '../components/FavoriteBurst';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { useNow } from '../hooks/useNow';
import { openHeadlinerDetail } from '../navigation/scheduleNavigation';
import type { AutographStackParamList, RootTabParamList, ScheduleStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { getHeadlinerById } from '../utils/headlinersCore';
import { resolveHeadlinerLastFm } from '../utils/headlinerGroups';

type Props =
  | NativeStackScreenProps<AutographStackParamList, 'AutographDetail'>
  | NativeStackScreenProps<ScheduleStackParamList, 'AutographDetail'>;

export function AutographDetailScreen({ navigation, route }: Props) {
  const { data, isInitialLoading } = useAppData();
  const now = useNow();
  const { isAutographFavorite, toggleAutographFavorite } = useFavorites();

  const session = useMemo(
    () => data.autographs.find((item) => item.id === route.params.sessionId),
    [data.autographs, route.params.sessionId],
  );

  const headliner = useMemo(
    () => (session ? getHeadlinerById(data.headliners, session.headlinerId) : undefined),
    [data.headliners, session],
  );

  const lastfm = useMemo(
    () => (headliner ? resolveHeadlinerLastFm(headliner, data.headliners) : undefined),
    [data.headliners, headliner],
  );

  const topTracks = useMemo(
    () => (lastfm?.topTracks ?? []).slice(0, HEADLINER_TOP_TRACKS_PREVIEW),
    [lastfm],
  );

  if (!session) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="Автограф-сессия" back />
        <Text style={styles.empty}>{isInitialLoading ? 'Загружаем встречу…' : 'Сессия не найдена'}</Text>
      </SafeAreaView>
    );
  }

  const isFavorite = isAutographFavorite(session.id);

  const openHeadliner = () => {
    if (!headliner) {
      return;
    }
    const rootNavigation = navigation.getParent() as NavigationProp<RootTabParamList> | undefined;
    if (!rootNavigation) {
      return;
    }
    openHeadlinerDetail(rootNavigation, headliner.id);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Автограф-сессия" back>
        <FavoriteBurst inHeader
          isFavorite={isFavorite}
          onToggleFavorite={() => toggleAutographFavorite(session.id)}
          label={session.artist}
        />
      </ScreenHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AutographHeroCard session={session} now={now} />

        <View style={styles.buttonWrap}>
          {headliner ? (
            <HeadlinerTeaserCard
              headliner={headliner}
              allHeadliners={data.headliners}
              onPress={openHeadliner}
            />
          ) : null}
          <FavoriteBurst
            isFavorite={isFavorite}
            onToggleFavorite={() => toggleAutographFavorite(session.id)}
            label={session.artist}
            actionLabel={isFavorite ? 'Убрать встречу из плана' : 'Добавить встречу в план'}
            caption={isFavorite ? 'УБРАТЬ ИЗ ПЛАНА' : 'ДОБАВИТЬ В ПЛАН'}
          />
        </View>

        {headliner && topTracks.length ? (
          <HeadlinerTopTracksPreview
            headliner={headliner}
            tracks={topTracks}
            onOpenHeadliner={openHeadliner}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  buttonWrap: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xxxl,
  },
});
