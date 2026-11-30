import { useEffect } from 'react';
import { packingListStore } from '../storage/packingListStore';

export function PackingListPreloader() {
  useEffect(() => {
    void packingListStore.hydrate();
    const timer = setTimeout(() => { void import('../screens/PackingListScreen').catch(() => {}); }, 1800);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
