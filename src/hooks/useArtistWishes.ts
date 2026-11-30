import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { artistWishesStore } from '../api/artistWishesStore';

export function useArtistWishes(year: number) {
  const state = useSyncExternalStore(artistWishesStore.subscribe, () => artistWishesStore.getSnapshot(year), () => artistWishesStore.getSnapshot(year));
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const refresh = () => { if (AppState.currentState === 'active') void artistWishesStore.refresh(year); };
    refresh();
    const timer = setInterval(refresh, 30_000);
    const appState = AppState.addEventListener('change', next => { if (next === 'active') refresh(); });
    if (Platform.OS === 'web') window.addEventListener('online', refresh);
    return () => { clearInterval(timer); appState.remove(); if (Platform.OS === 'web') window.removeEventListener('online', refresh); };
  }, [year, focused]);
  return { ...state, focused, refresh: () => artistWishesStore.refresh(year, true), toggle: (id: string) => artistWishesStore.toggle(year, id) };
}
