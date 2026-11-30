import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { foodReviewsStore, EMPTY_FOOD_REVIEWS } from '../api/foodReviewsStore';

export function useFoodReviews(vendorId?: string, reviewsOpen = false) {
  const state = useSyncExternalStore(foodReviewsStore.subscribe, foodReviewsStore.getSnapshot, foodReviewsStore.getSnapshot);
  const focused = useIsFocused(), userId = state.session?.user?.id;
  useEffect(() => {
    if (!focused) return;
    const refresh = () => { if (AppState.currentState === 'active') { void foodReviewsStore.refreshRatings(); if (vendorId) void foodReviewsStore.refreshMine(vendorId); if (vendorId && reviewsOpen) void foodReviewsStore.refreshReviews(vendorId); } };
    refresh();
    const timer = setInterval(refresh, 60_000);
    const app = AppState.addEventListener('change', next => { if (next === 'active') refresh(); });
    if (Platform.OS === 'web') window.addEventListener('online', refresh);
    return () => { clearInterval(timer); app.remove(); if (Platform.OS === 'web') window.removeEventListener('online', refresh); };
  }, [focused, vendorId, reviewsOpen, userId, state.session?.bearer, state.session?.csrf, state.feed?.year]);
  return { ...state, focused, vendor: vendorId ? state.vendors[vendorId] || EMPTY_FOOD_REVIEWS : EMPTY_FOOD_REVIEWS, rating: state.feed?.ratings.find(item => item.vendorId === vendorId) ?? null };
}
