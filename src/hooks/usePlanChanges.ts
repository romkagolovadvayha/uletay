import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProgramEvent } from '../components/programEvents';
import { favoriteKey } from '../utils/favoriteKeys';
import { readPlanHistory, updatePlanHistory, type PlanChange, type PlanHistory } from '../utils/planChanges';

export function usePlanChanges(
  scope: string, ready: boolean, events: ProgramEvent[], favorites: string[], owner: (key: string) => string,
) {
  const key = '@uletay_plan_history:' + scope;
  const [loaded, setLoaded] = useState<{ key: string; changes: PlanChange[] } | null>(null);
  const previous = useRef<{ key: string; history: PlanHistory } | null>(null);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    if (!ready) return;
    let active = true;
    // Read, compare and write in order even when a refresh and a favorite edit coincide.
    writes.current = writes.current.then(async () => {
      if (previous.current?.key !== key) {
        const value = await AsyncStorage.getItem(key).catch(() => null);
        previous.current = { key, history: readPlanHistory(value) };
      }
      const { history } = previous.current;
      const next = updatePlanHistory(history, events, favorites, Date.now(), owner);
      previous.current = { key, history: next };
      if (active) {
        setLoaded(state => state?.key === key && state.changes === next.changes
          ? state : { key, changes: next.changes });
      }
      const encoded = JSON.stringify(next);
      if (encoded !== JSON.stringify(history)) await AsyncStorage.setItem(key, encoded);
    }).catch(() => {
      // The in-memory snapshot still works if local storage is unavailable.
    });
    return () => { active = false; };
  }, [events, favorites, key, owner, ready]);

  return useMemo(() => {
    if (loaded?.key !== key) return [];
    const selected = new Set(favorites);
    return loaded.changes.filter(item => selected.has(favoriteKey(item.kind, item.id)));
  }, [favorites, key, loaded]);
}
