import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FavoriteBurst } from '../components/FavoriteBurst';
import { FoodCourtThumbnail } from '../components/FoodCourtCard';
import { MotionPressable } from '../components/MotionPressable';
import { ScreenHeader } from '../components/ScreenHeader';
import { NativeArtistCard } from '../components/festival-native/native-artist-card';
import {
  NativeButton,
  NativeIconButton,
} from '../components/festival-native/native-controls';
import { useIsTablet } from '../hooks/useIsTablet';
import { colors } from '../theme/colors';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { pillStyles } from '../theme/pillStyles';
import { appFont } from '../theme/typography';
import { useFavoriteSections, type FavoritesScreenProps } from './MyScheduleSections';

export function MyScheduleScreen({ navigation }: FavoritesScreenProps) {
  const { favorites, plan, artists, food, tabs, current, select } =
    useFavoriteSections(navigation);
  const { width } = useWindowDimensions();
  const [available, setAvailable] = useState(width);
  const insets = useSafeAreaInsets();
  const tablet = useIsTablet();
  const paddingBottom = (tablet ? 0 : NATIVE_NAV_HEIGHT) + insets.bottom + 24;

  return (
    <SafeAreaView
      style={f.screen}
      edges={['top']}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      <ScreenHeader title="Моё избранное" back>
        <NativeIconButton
          name="notifications-outline"
          label="Настроить напоминания"
          onPress={() => navigation.navigate('MoreTab', { screen: 'Settings' })}
        />
      </ScreenHeader>
      {favorites.isReady && (
        <MotionPressable accessibilityRole="link" onPress={plan.open} style={[f.glass, styles.plan]}>
          <Ionicons name="calendar-outline" color={colors.primary} size={24} />
          <View style={styles.foodText}>
            <Text style={styles.planTitle}>{plan.title}</Text>
            <Text style={styles.planSubtitle}>{plan.subtitle}</Text>
          </View>
          <Ionicons name="chevron-forward" color={colors.textSecondary} size={20} />
        </MotionPressable>
      )}
      <View
        style={[pillStyles.row, styles.tabs]}
        accessibilityRole="tablist"
        accessibilityLabel="Разделы избранного"
      >
        {tabs.map((tab) => {
          const active = tab.id === current.id;
          return (
            <MotionPressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.label + ', ' + tab.count}
              accessibilityState={{ selected: active }}
              onPress={() => select(tab.id)}
              style={[pillStyles.tab, active && pillStyles.selected]}
            >
              <Text numberOfLines={1} style={[pillStyles.label, active && pillStyles.selectedLabel]}>
                {tab.label} · {tab.count}
              </Text>
            </MotionPressable>
          );
        })}
      </View>
      {!favorites.isReady ? (
        <View style={styles.empty}>
          <Text style={f.muted}>Загружаем избранное…</Text>
        </View>
      ) : !current.count ? (
        <ScrollView contentContainerStyle={[styles.empty, { paddingBottom }]}>
          <Ionicons name="heart-outline" size={34} color={colors.primary} />
          <Text style={styles.emptyTitle}>{current.empty}</Text>
          <Text style={[f.body, styles.hint]}>{current.hint}</Text>
          <NativeButton primary labelStyle={styles.emptyAction} label={current.action} onPress={current.open} />
        </ScrollView>
      ) : current.id === 'food' ? (
        <FlatList
          key="food"
          data={food}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[f.content, styles.foodList, { paddingBottom }]}
          renderItem={({ item }) => (
            <View style={[f.glass, styles.foodRow]}>
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel={'Открыть меню ' + item.name}
                onPress={() =>
                  navigation.navigate('MoreTab', {
                    screen: 'FoodCourtDetail',
                    params: { vendorId: item.id },
                  })
                }
                style={styles.foodLink}
              >
                <FoodCourtThumbnail vendor={item} />
                <View style={styles.foodText}>
                  <Text style={styles.foodName}>
                    {item.name}
                  </Text>
                  <Text style={styles.foodSubtitle} numberOfLines={2}>
                    {[item.location, item.hours].filter(Boolean).join(' · ') || item.description}
                  </Text>
                </View>
              </MotionPressable>
              <FavoriteBurst
                label={item.name}
                isFavorite
                onToggleFavorite={() => favorites.toggleFoodFavorite(item.id)}
              />
            </View>
          )}
        />
      ) : (
        <FlatList
          key="artists"
          data={artists}
          numColumns={2}
          columnWrapperStyle={styles.artistRow}
          removeClippedSubviews={false}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[f.content, { paddingBottom }]}
          renderItem={({ item }) => (
            <NativeArtistCard
              artist={item}
              width={(available - 40) / 2}
              saved
              onSave={() => favorites.toggleArtistFavorite(item.id)}
              onOpen={() =>
                navigation.navigate('HeadlinersTab', {
                  screen: 'HeadlinerDetail',
                  params: { headlinerId: item.id },
                })
              }
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabs: { flexWrap: 'wrap', paddingHorizontal: 14, paddingBottom: 14 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 14, marginBottom: 14, padding: 14 },
  artistRow: { gap: 12, marginBottom: 12 },
  foodList: { gap: 10 },
  foodRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  foodLink: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  foodText: { flex: 1, minWidth: 0, gap: 5 },
  planTitle: { ...f.body, ...appFont('bold'), fontSize: 16, lineHeight: 25 },
  planSubtitle: { ...f.muted, fontSize: 13, lineHeight: 20 },
  foodName: { ...f.sectionTitle, fontSize: 27, lineHeight: 28, letterSpacing: -.675 },
  foodSubtitle: { ...f.muted, lineHeight: 19 },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 14 },
  emptyTitle: { ...f.sectionTitle, textAlign: 'center', fontSize: 36, lineHeight: 37, letterSpacing: -.9 },
  emptyAction: { fontSize: 16, lineHeight: 24 },
  hint: { fontSize: 16, lineHeight: 25, color: colors.textSecondary, textAlign: 'center', maxWidth: 280 },
});
