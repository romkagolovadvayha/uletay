import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { build } from 'esbuild';

// Exercise the same provider and hooks used by both clients, without a device,
// a network service or access to the visitor's actual storage.
let mode = 'real', now = new Date('2027-07-09T18:00:00+04:00'), favorites;
const event = (id, date) => ({
  id, date, artist: id, headlinerId: id, stageId: 'south', startTime: '16:00', endTime: '17:00',
});
const schedule = [event('past', '2027-07-08'), event('today', '2027-07-09'), event('next', '2027-07-10')];
const data = {
  festival: { startDate: '2027-07-07', endDate: '2027-07-11', year: 2027 },
  stages: [{ id: 'south', name: 'Южная' }], schedule,
  headliners: schedule.map(({ id }) => ({ id, name: id, years: [2027] })),
  autographs: [{ ...schedule[1], id: 'sign', startTime: '12:00', endTime: '12:20' }],
};
const writes = [], reminders = [];
const storage = {
  getItem: async () => JSON.stringify(['artist:today', 'food:real']),
  setItem: async (key, value) => writes.push([key, JSON.parse(value)]),
};

// Keep hook state between calls and replay render-time resets on a mode change.
let hooks;
function mount(render) {
  const values = [];
  let index, dirty, first = true;
  function useState(initial) {
    const i = index++;
    if (i === values.length) values.push(typeof initial === 'function' ? initial() : initial);
    return [values[i], change => {
      const next = typeof change === 'function' ? change(values[i]) : change;
      if (!Object.is(values[i], next)) dirty = true;
      values[i] = next;
    }];
  }
  return (...args) => {
    hooks = { useState, useEffect: fn => { if (first) fn(); } };
    for (let pass = 0; pass < 10; pass++) {
      index = 0;
      dirty = false;
      const value = render(...args);
      first = false;
      if (!dirty) return value;
    }
    throw new Error('Render did not settle');
  };
}
const mocks = {
  react: {
    createContext: () => ({}), createElement: (_, props) => props.value,
    useState: initial => hooks.useState(initial), useEffect: fn => hooks.useEffect(fn),
    useMemo: fn => fn(), useCallback: fn => fn, useDeferredValue: value => value,
    useRef: current => hooks.useState({ current })[0],
  },
  'react/jsx-runtime': { jsx: (_, props) => props.value },
  'react-native': { Platform: { OS: 'web' } },
  'expo-notifications': {},
  '../context/NotificationSettingsContext': { useNotificationSettings: () => ({ ready: true, enabled: true }) },
  '../utils/favoriteNotifications': {
    loadNotifiedIds: async () => new Set(),
    syncFavoriteNotifications: keys => reminders.push(['device', keys]),
  },
  '../utils/remotePushNotifications': {
    syncWebPushFavorites: async keys => reminders.push(['web', keys]),
  },
  '../utils/notificationInbox': {},
  '@react-native-async-storage/async-storage': storage,
  '../config/api': {}, '../utils/webAnalytics': { trackWebEvent() {} },
  './DemoModeContext': { useDemoMode: () => ({ mode, ready: true }) },
  './useNow': { useNow: () => now }, './useFavorites': { useFavorites: () => favorites },
  './useProgramNotice': { useProgramNotice: () => ({}) },
  '../hooks/usePlanChanges': { usePlanChanges(_, ready) {
    if (mode === 'demo') assert.equal(ready, false, 'Demo history stays off disk');
    return [];
  } },
};
mocks['./DataContext'] = mocks['../context/DataContext'] = {
  useAppData: () => ({ data, dataSource: mode === 'demo' ? 'demo' : 'remote', isInitialLoading: false }),
};
mocks['../hooks/useFavorites'] = mocks['./useFavorites'];
const bundle = await build({
  stdin: { contents: `
    export { FavoritesProvider } from './src/context/FavoritesContext';
    export { useFestivalProgram } from './src/hooks/useFestivalProgram';
    export { useFavoriteNotifications } from './src/hooks/useFavoriteNotifications';
  `, resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'cjs', write: false,
  plugins: [{ name: 'dependencies', setup(api) {
    api.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(mocks, path) ? { path, external: true } : undefined);
  } }],
});
const app = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(name => mocks[name], app, app.exports);
const provider = mount(() => app.exports.FavoritesProvider({}));
provider();
await setImmediate();
const original = provider().favorites;
assert(provider().isFoodFavorite('real'));
mode = 'demo';
assert(!provider().isFoodFavorite('real'));
assert(provider().isAutographFavorite('sign'));
provider().toggleFavorite('today');
assert(!provider().isArtistFavorite('today'));
provider().undoFavorite();
assert(provider().isFavorite('today'));
provider().toggleAutographFavorite('sign');
assert(!provider().isAutographFavorite('sign'));
assert(provider().isFavorite('today'));
provider().toggleArtistFavorite('past');
assert(provider().isFavorite('past'));
assert(provider().lastEdit.added);
assert.equal(provider().lastAddedFavorite, null, 'Demo saves must not request device notifications');
provider().toggleFoodFavorite('demo');
provider().toggleFavorite('today');
favorites = provider();
mount(app.exports.useFavoriteNotifications)();
assert.deepEqual(reminders, [], 'Demo edits never replace real reminders or web favorites');
mode = 'real';
assert.deepEqual(provider().favorites, original);
assert.equal(provider().lastEdit, null);
assert.equal(provider().lastAddedFavorite, null);
provider().undoFavorite();
await setImmediate();
assert.deepEqual(writes, []);
mode = 'demo';
assert(provider().isAutographFavorite('sign'));
assert(!provider().isFoodFavorite('demo'));
assert(!provider().isFavorite('past'));
mode = 'real';
provider().toggleArtistFavorite('past');
provider().toggleFavorite('next');
await setImmediate();
assert.equal(writes.length, 2);
favorites = provider();
mount(app.exports.useFavoriteNotifications)();
assert.deepEqual(reminders, [['device', favorites.favorites], ['web', favorites.favorites]]);
const program = mount((view = 'plan') => app.exports.useFestivalProgram({ navigation: { getParent: () => null }, view }));
assert.equal(program().count, 1);
program().setQuery('past');
assert.equal(program().count, 0);
assert.equal(program().summary, 'Показано 0 из 1');
assert.equal(program().empty.action.label, 'Показать прошедшие');
program().empty.action.run();
assert.equal(program().count, 1);
program().sections[0].past.toggle();
program().setQuery('today');
assert.equal(program().count, 0, 'The current time marker is not an event');
assert.deepEqual(program().sections[0].items.map(item => item.kind), ['now']);
program().setQuery('missing');
assert.equal(program().empty.action.label, 'Сбросить фильтры');
program().reset();
now = new Date('2027-07-10T03:59:59+04:00');
assert.equal(program('schedule').date, '2027-07-09');
now = new Date('2027-07-10T04:00:00+04:00');
assert.equal(program('schedule').date, '2027-07-10');
program('schedule').setDate('2027-07-07');
now = new Date('2027-07-11T18:00:00+04:00');
assert.equal(program('schedule').date, '2027-07-07');
mode = 'demo';
now = new Date('2027-07-09T18:00:00+04:00');
assert.equal(program('schedule').date, '2027-07-09');
program('schedule').setDate('2027-07-08');
mode = 'real';
assert.equal(program('schedule').date, '2027-07-07');
mode = 'demo';
assert.equal(program('schedule').date, '2027-07-09');
console.log('PASS: demo isolation, real persistence, plan visibility, festival day rollover and manual selection');
