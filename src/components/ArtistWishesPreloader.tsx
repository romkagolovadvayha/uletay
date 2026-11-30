import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useRawAppData } from '../context/DataContext';
import { artistWishesStore } from '../api/artistWishesStore';
import { resolveMediaUrl } from '../config/api';

export function ArtistWishesPreloader() {
  const { data } = useRawAppData(), year = data.festival.year;
  const state = useSyncExternalStore(artistWishesStore.subscribe, () => artistWishesStore.getSnapshot(year), () => artistWishesStore.getSnapshot(year));
  const warmed = useRef(new Set<string>());
  useEffect(() => {
    const preload = () => { void artistWishesStore.refresh(year); };
    preload();
    const timer = setTimeout(() => { void import('../screens/ArtistWishesScreen').catch(() => undefined); }, 250);
    const subscription = AppState.addEventListener('change', next => { if (next === 'active') preload(); });
    if (Platform.OS === 'web') window.addEventListener('online', preload);
    return () => { clearTimeout(timer); subscription.remove(); if (Platform.OS === 'web') window.removeEventListener('online', preload); };
  }, [year]);
  useEffect(() => {
    const urls = state.feed?.artists.slice(0, 12).map(artist => resolveMediaUrl(artist.imageUrl)).filter((url): url is string => !!url && !warmed.current.has(url)) ?? [];
    urls.forEach(url => warmed.current.add(url));
    if (urls.length) void Image.prefetch(urls).catch(() => { urls.forEach(url => warmed.current.delete(url)); });
  }, [state.feed]);
  return null;
}
