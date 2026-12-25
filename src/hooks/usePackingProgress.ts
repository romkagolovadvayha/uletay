import { useEffect, useSyncExternalStore } from 'react';
import { packingProgress } from '../../shared/packing-list';
import { packingListStore } from '../storage/packingListStore';

export function usePackingProgress() {
  const state = useSyncExternalStore(packingListStore.subscribe, packingListStore.getSnapshot, packingListStore.getSnapshot);
  useEffect(() => { void packingListStore.hydrate(); }, []);
  const { done, total } = packingProgress(state.data);
  return { done, total, remaining: total - done, ready: state.hydrated };
}
