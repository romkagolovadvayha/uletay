import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY_PACKING_DATA, PACKING_ITEMS, PACKING_GROUPS, PACKING_MAX_CUSTOM, packingTitle, parsePackingData, type PackingData, type PackingGroup } from '../../shared/packing-list';
export const PACKING_STORAGE_KEY = '@uletay_packing_list_v1';
type Snapshot = { data: PackingData; hydrated: boolean; error: string | null };
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;
export function createPackingListStore(storage: Storage = AsyncStorage, readSync?: () => string | null) {
  let raw: string | null = null; try { raw = readSync?.() || null; } catch { /* Private browsing may block storage. */ }
  let state: Snapshot = { data: raw ? parsePackingData(raw) : { ...EMPTY_PACKING_DATA }, hydrated: !!raw, error: null };
  let hydration: Promise<void> | null = null, writes = Promise.resolve(), sequence = 0;
  const listeners = new Set<() => void>(), early: ((data: PackingData) => PackingData)[] = [];
  const publish = (patch: Partial<Snapshot>) => { state = { ...state, ...patch }; for (const listener of listeners) listener(); };
  function persist() {
    const data = JSON.stringify(state.data);
    writes = writes.catch(() => {}).then(() => storage.setItem(PACKING_STORAGE_KEY, data)).then(() => { if (JSON.stringify(state.data) === data && state.error) publish({ error: null }); }).catch(() => { publish({ error: 'Не удалось сохранить список на устройстве' }); });
  }
  function hydrate(): Promise<void> {
    if (state.hydrated) return Promise.resolve();
    if (hydration) return hydration;
    hydration = (async () => {
      let cached: PackingData;
      try { cached = parsePackingData(await storage.getItem(PACKING_STORAGE_KEY)); }
      catch { publish({ error: 'Не удалось прочитать сохранённый список' }); return; }
      for (const change of early) cached = change(cached);
      const changed = early.length > 0; early.length = 0;
      publish({ data: cached, hydrated: true }); if (changed) persist();
    })().finally(() => { hydration = null; }); return hydration;
  }
  function change(update: (data: PackingData) => PackingData) {
    if (!state.hydrated) early.push(update);
    publish({ data: update(state.data), error: null });
    if (state.hydrated) persist(); else void hydrate();
  }
  function check(id: string, checked: boolean) { change(data => ({ ...data, checked: checked ? [...new Set([...data.checked, id])] : data.checked.filter(item => item !== id) })); }
  function add(title: string, group: PackingGroup) {
    title = packingTitle(title);
    if (!PACKING_GROUPS.some(item => item.id === group)) throw Error('Выберите раздел');
    if (state.data.custom.length >= PACKING_MAX_CUSTOM) throw Error('В списке уже 60 своих пунктов');
    const item = { id: `custom-${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2, 7)}`, title, group, icon: 'bag', custom: true };
    change(data => ({ ...data, custom: [...data.custom, item].slice(0, PACKING_MAX_CUSTOM) })); return item.id;
  }
  function remove(id: string) { change(data => ({ ...data, custom: data.custom.filter(item => item.id !== id), checked: data.checked.filter(item => item !== id), hidden: PACKING_ITEMS.some(item => item.id === id) ? [...new Set([...data.hidden, id])] : data.hidden })); }
  return { subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }, getSnapshot: () => state, hydrate, check, add, remove,
    restore: () => change(data => ({ ...data, hidden: [] })), reset: () => change(data => ({ ...data, checked: [] })), retry: () => { if (state.hydrated) persist(); else void hydrate(); }, settled: () => writes };
}
export const packingListStore = createPackingListStore(AsyncStorage, () => typeof localStorage === 'undefined' ? null : localStorage.getItem(PACKING_STORAGE_KEY));
