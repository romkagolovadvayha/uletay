import React, { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { foodReviewsStore } from '../api/foodReviewsStore';
import { formatFoodRating, type FoodRating } from '../../shared/food-reviews';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';

export function useFoodRating(vendorId: string) {
  const feed = useSyncExternalStore(foodReviewsStore.subscribe, () => foodReviewsStore.getSnapshot().feed, () => foodReviewsStore.getSnapshot().feed);
  useEffect(() => { void foodReviewsStore.refreshRatings(); }, []);
  const rating = feed?.ratings.find(item => item.vendorId === vendorId);
  return rating && rating.count > 0 && rating.average != null ? rating : null;
}
export function FoodRatingBadge({ rating }: { rating: FoodRating | null }) {
  if (!rating || rating.count < 1 || rating.average == null) return null;
  return <View style={styles.badge} accessibilityLabel={`Рейтинг ${formatFoodRating(rating.average)} из 5 за ${rating.year} год`}><Text style={styles.label}>{formatFoodRating(rating.average)}</Text><Ionicons name="star" size={13} color={colors.primary} /></View>;
}
const styles = StyleSheet.create({ badge: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(16,11,15,.8)' }, label: { ...appFont('bold'), fontSize: 12, lineHeight: 17, color: colors.primary } });
