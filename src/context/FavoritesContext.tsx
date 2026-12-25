import { trackWebEvent } from '../utils/webAnalytics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type FavoriteType, favoriteKey, normalizeFavoriteKeys } from '../utils/favoriteKeys';
import { artistFavorites } from '../utils/artistSlots';
import { buildDemoFavoriteKeys } from '../utils/demoData';
import { buildProgram, type ProgramEvent } from '../components/programEvents';
import { usePlanChanges } from '../hooks/usePlanChanges';
import { planConflicts, type PlanChange, type PlanConflict } from '../utils/planChanges';
import { useAppData } from './DataContext';
import { useDemoMode } from './DemoModeContext';

const FAVORITES_KEY = '@uletay_favorites';

type FavoriteTarget = { type: FavoriteType; id: string };
type FavoriteEdit = FavoriteTarget & {
  added: boolean;
  previous: string[];
};
type PlanWarning = { candidate: ProgramEvent; conflicts: PlanConflict[] }[];

type FavoritesContextValue = {
  program: ProgramEvent[];
  planEvents: ProgramEvent[];
  planChanges: PlanChange[];
  planWarning: PlanWarning | null;
  resolvePlanWarning: (accept: boolean) => void;
  lastEdit: FavoriteEdit | null;
  undoFavorite: () => void;
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  isAutographFavorite: (id: string) => boolean;
  toggleAutographFavorite: (id: string) => void;
  isFoodFavorite: (id: string) => boolean;
  toggleFoodFavorite: (id: string) => void;
  isArtistFavorite: (id: string) => boolean;
  toggleArtistFavorite: (id: string) => void;
  lastAddedFavorite: { type: FavoriteType; id: string } | null;
  addedToastVisible: boolean;
  hideAddedToast: () => void;
  isReady: boolean;
  storageError: boolean;
};

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { mode, ready: modeReady } = useDemoMode();
  const { data, isInitialLoading } = useAppData();
  const [favorites, setFavorites] = useState<string[]>([]);
  const favoritesRef=useRef<string[]>([]);
  const storageWrite=useRef<Promise<void>>(Promise.resolve());
  const [storageError,setStorageError]=useState(false);
  const [demoEdits, setDemoEdits] = useState<string[] | null>(null);
  const [sessionMode, setSessionMode] = useState(mode);
  const [restored, setRestored] = useState(false);
  const isReady = modeReady && restored;
  const [lastEdit, setLastEdit] = useState<FavoriteEdit | null>(null);
  const [pending, setPending] = useState<FavoriteTarget | null>(null);
  const addedToastVisible = !!lastEdit;
  const [lastAddedFavorite, setLastAddedFavorite] = useState<{ type: FavoriteType; id: string } | null>(null);

  if (sessionMode !== mode) {
    setSessionMode(mode);
    setDemoEdits(null);
    setPending(null);
    setLastEdit(null);
    setLastAddedFavorite(null);
  }

  useEffect(() => {
    AsyncStorage.getItem(FAVORITES_KEY)
      .then((value) => {
        if (!value) {
          return;
        }
        try {
          const keys = normalizeFavoriteKeys(JSON.parse(value));
          favoritesRef.current = keys;
          setFavorites(keys);
        } catch {
          setFavorites([]);
        }
      })
      .catch(()=>setStorageError(true))
      .finally(() => setRestored(true));
  }, []);

  const demoFavoriteKeys = useMemo(() => {
    if (mode !== 'demo') {
      return [] as string[];
    }
    const seedKey = `${data.festival.startDate}:${data.festival.endDate}`;
    return buildDemoFavoriteKeys(data.schedule, data.autographs, seedKey);
  }, [data.autographs, data.festival.endDate, data.festival.startDate, data.schedule, mode]);

  const events = useMemo(() => buildProgram(data), [data]);
  const links = useMemo(() => artistFavorites(data.headliners, events), [data.headliners, events]);
  // Demo performances can refer to real artists. Keep the whole selection,
  // including removals and undo, in memory for this demo session only.
  const activeKeys = mode === 'demo' ? demoEdits ?? demoFavoriteKeys : favorites;
  const selected = useMemo(() => links.expand(activeKeys), [activeKeys, links]);
  const effectiveFavorites = useMemo(() => [...selected], [selected]);
  const program = useMemo(() => events.map(event =>
    selected.has(favoriteKey(event.kind, event.id)) ? { ...event, saved: true } : event,
  ), [events, selected]);
  const planEvents = useMemo(() => program.filter(event => event.saved), [program]);
  const planChanges = usePlanChanges(
    mode + ':' + data.festival.year, mode === 'real' && isReady && !isInitialLoading,
    planEvents, effectiveFavorites, links.owner,
  );
  const eventsFor = useCallback(({ type, id }: FavoriteTarget) => {
    const owner = links.owner(favoriteKey(type, id));
    return program.filter(event => links.owner(favoriteKey(event.kind, event.id)) === owner);
  }, [links, program]);
  const planWarning = useMemo(() => {
    if (!pending) return null;
    const candidates = eventsFor(pending).filter(event => !event.saved);
    return candidates.length ? candidates.map(candidate => ({
      candidate, conflicts: planConflicts(candidate, planEvents),
    })) : null;
  }, [eventsFor, pending, planEvents]);

  const persist = useCallback((next: string[], added?: { type: FavoriteType; year?: number }) => {
    favoritesRef.current=next;
    setFavorites(next);
    storageWrite.current=storageWrite.current.catch(()=>{}).then(()=>AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next))).then(() => {
      setStorageError(false);
      if (added) trackWebEvent('favorite_added', {content_type: added.type, year: added.year});
    }).catch(()=>setStorageError(true));
    return storageWrite.current;
  }, []);

  const hideAddedToast = useCallback(() => setLastEdit(null), []);

  const applyEdit = useCallback((target: FavoriteTarget, added: boolean) => {
    const { type, id } = target;
    const key = favoriteKey(type, id);
    const previous = mode === 'demo' ? activeKeys : favoritesRef.current;
    const next = links.update(previous, key, added);
    if (mode === 'demo') {
      setDemoEdits(next);
    } else if (added || next.length !== previous.length) {
      const year = type === 'artist'
        ? data.headliners.find(artist => artist.id === id)?.years.slice().sort((a, b) => b - a)[0]
        : data.festival.year;
      void persist(next, added ? { type, year } : undefined);
    }

    // When the time is known, the toast opens the plan and the reminder refers to the set.
    const show = type === 'artist' ? eventsFor(target)[0] : undefined;
    const feedback = show ? { type: show.kind, id: show.id } : target;
    setLastEdit({ ...feedback, added, previous });
    setLastAddedFavorite(added && mode === 'real' ? feedback : null);
  }, [activeKeys, data.festival.year, data.headliners, eventsFor, links, mode, persist]);

  const undoFavorite = useCallback(() => {
    if (!lastEdit) return;
    if (mode === 'demo') setDemoEdits(lastEdit.previous);
    else if (favoritesRef.current !== lastEdit.previous) void persist(lastEdit.previous);
    setLastEdit(null);
    setLastAddedFavorite(null);
  }, [lastEdit, mode, persist]);

  const resolvePlanWarning = useCallback((accept: boolean) => {
    setPending(null);
    if (accept && pending && planWarning) applyEdit(pending, true);
  }, [applyEdit, pending, planWarning]);

  const toggle = useCallback((type: FavoriteType, id: string) => {
    if (!isReady) return;
    const target = { type, id };
    const added = !selected.has(links.owner(favoriteKey(type, id)));
    if (added && planEvents.length &&
        eventsFor(target).some(event => planConflicts(event, planEvents).length > 0)) {
      setLastEdit(null);
      setPending(target);
      return;
    }
    applyEdit(target, added);
  }, [applyEdit, eventsFor, isReady, links, planEvents, selected]);

  const isFavorite = useCallback((id: string) => selected.has(favoriteKey('performance', id)), [selected]);
  const toggleFavorite = useCallback((id: string) => toggle('performance', id), [toggle]);

  const isAutographFavorite = useCallback((id: string) => selected.has(favoriteKey('autograph', id)), [selected]);
  const toggleAutographFavorite = useCallback((id: string) => toggle('autograph', id), [toggle]);

  const isFoodFavorite = useCallback((id: string) => selected.has(favoriteKey('food', id)), [selected]);
  const toggleFoodFavorite = useCallback((id: string) => toggle('food', id), [toggle]);

  const isArtistFavorite = useCallback(
    (id: string) => selected.has(links.owner(favoriteKey('artist', id))), [links, selected],
  );
  const toggleArtistFavorite = useCallback((id: string) => toggle('artist', id), [toggle]);

  const value = useMemo(
    () => ({
      favorites: effectiveFavorites,
      isFavorite,
      toggleFavorite,
      isAutographFavorite,
      toggleAutographFavorite,
      isFoodFavorite,
      toggleFoodFavorite,
      isArtistFavorite,
      toggleArtistFavorite,
      program,
      planEvents,
      planChanges,
      planWarning,
      resolvePlanWarning,
      lastEdit,
      undoFavorite,
      lastAddedFavorite,
      addedToastVisible,
      hideAddedToast,
      isReady,
      storageError: mode === 'real' && storageError,
    }),
    [
      effectiveFavorites,
      isFavorite,
      toggleFavorite,
      isAutographFavorite,
      toggleAutographFavorite,
      isFoodFavorite,
      toggleFoodFavorite,
      isArtistFavorite,
      toggleArtistFavorite,
      program,
      planEvents,
      planChanges,
      planWarning,
      resolvePlanWarning,
      lastEdit,
      undoFavorite,
      lastAddedFavorite,
      addedToastVisible,
      hideAddedToast,
      isReady,
      mode,
      storageError,
    ],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within FavoritesProvider');
  }
  return context;
}
