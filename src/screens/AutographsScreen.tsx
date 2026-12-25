import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AutographSessionRows } from '../components/AutographSessionRow';
import { ScreenHeader } from '../components/ScreenHeader';
import { DateTabBar } from '../components/DateTabBar';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { useFestivalSelectedDate } from '../hooks/useFestivalSelectedDate';
import { useIsTablet } from '../hooks/useIsTablet';
import { useNow } from '../hooks/useNow';
import { AutographStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { isDateWithinFestival } from '../seo/seoRouteUtils';
import { filterByFestivalDay, getFestivalDates, sortByStartTime } from '../utils/scheduleHelpers';

type Props = NativeStackScreenProps<AutographStackParamList, 'AutographsMain'>;

export function AutographsScreen({ navigation }: Props) {
  const { data, dataSource } = useAppData();
  const now = useNow(15000);
  const tablet = useIsTablet();
  const { bottom } = useSafeAreaInsets();
  const paddingBottom = spacing.xxl + bottom + (Platform.OS === 'web' || tablet ? 0 : NATIVE_NAV_HEIGHT);
  const { isAutographFavorite, toggleAutographFavorite } = useFavorites();
  const festivalDates = useMemo(
    () => getFestivalDates(data.festival.startDate, data.festival.endDate),
    [data.festival.endDate, data.festival.startDate],
  );
  const [selectedDate, setSelectedDate] = useFestivalSelectedDate(
    data.festival.startDate,
    data.festival.endDate,
    now,
    undefined,
    dataSource === 'demo',
  );

  const daySessions = useMemo(
    () => sortByStartTime(filterByFestivalDay(data.autographs, selectedDate)),
    [data.autographs, selectedDate],
  );
  const hasPublishedSessions = data.autographs.some((item) =>
    isDateWithinFestival(item.date, data.festival),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Автографы" back />

      <View style={styles.tabsWrap}>
        <DateTabBar dates={festivalDates} selectedDate={selectedDate} onSelect={setSelectedDate} variant="red" />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {daySessions.length > 0 ? (
          <AutographSessionRows
            sessions={daySessions}
            headliners={data.headliners}
            now={now}
            selectedDate={selectedDate}
            isFavorite={isAutographFavorite}
            onToggleFavorite={toggleAutographFavorite}
            onPress={(sessionId) => navigation.navigate('AutographDetail', { sessionId })}
          />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {hasPublishedSessions
                ? 'Нет автограф-сессий в этот день'
                : `Автограф-сессии Улетай ${data.festival.year} ещё не опубликованы. Следите за обновлениями.`}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  tabsWrap: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xl / 2,
  },
  content: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  empty: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
  },
});
