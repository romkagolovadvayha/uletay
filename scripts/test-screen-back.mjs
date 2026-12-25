import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CommonActions, StackActions, StackRouter, TabRouter } from '@react-navigation/routers';
import { transform } from 'esbuild';

// Exercise the screen handler with real stack actions, without starting React Native.
const navigationRef = {};
async function loadNavigation(file) {
  const source = readFileSync(new URL('../src/navigation/' + file, import.meta.url), 'utf8');
  const { code } = await transform(source, { loader: 'ts', format: 'cjs' });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', code)(module, module.exports, name => {
    if (name === '@react-navigation/native') return { CommonActions, StackActions };
    if (name === './navigationRef') return { navigationRef };
    if (name === './linking') return { setHeadlinersInMoreTab() {} };
    throw new Error('Unexpected navigation dependency ' + name);
  });
  return module.exports;
}
const { goBackFromScreen } = await loadNavigation('screenBack.ts');
const { openHomeArtist, openMoreSection } = await loadNavigation('scheduleNavigation.ts');

function back(tab, screens = [], { ready = true, history = true, key = 'active-stack', from } = {}) {
  const actions = [];
  const state = screens.length ? {
    key, index: screens.length - 1, routes: screens.map(name => ({ name })),
  } : undefined;
  Object.assign(navigationRef, {
    isReady: () => ready,
    getRootState() {
      assert.ok(ready, 'Do not read navigation state before initialization');
      return {
        index: 1,
        routes: [
          { name: 'HomeTab', key: 'home' },
          { name: tab, key: 'active', state },
          { name: 'MapTab', key: 'map' },
        ],
        history: from ? [{ type: 'route', key: from }, { type: 'route', key: 'active' }] : undefined,
      };
    },
    canGoBack: () => history,
    goBack: () => actions.push('back'),
    navigate: name => actions.push(name),
    dispatch: action => actions.push(action),
  });
  goBackFromScreen();
  return actions;
}

assert.deepEqual(back('HomeTab', [], { ready: false }), []);
assert.deepEqual(back('HeadlinersTab', ['HeadlinersMain', 'HeadlinerDetail']), ['back']);
assert.deepEqual(back('HeadlinersTab', ['HeadlinerDetail'], { from: 'home' }), ['back']);
assert.deepEqual(back('HeadlinersTab', ['HeadlinerDetail'], { from: 'map' }),
  back('HeadlinersTab', ['HeadlinerDetail']));
assert.deepEqual(back('HeadlinersTab', ['HeadlinerDetail'], { from: 'home', history: false }),
  back('HeadlinersTab', ['HeadlinerDetail']));
assert.deepEqual(back('MoreTab', ['PackingList'], { from: 'home' }), ['back']);
assert.deepEqual(back('MoreTab', ['PackingList'], { history: false }), ['HomeTab']);
assert.deepEqual(back('ScheduleTab', ['ScheduleMain', 'AutographDetail']), ['back']);
assert.deepEqual(back('MoreTab', ['MoreHome', 'FoodCourtMain', 'FoodCourtDetail']), ['back']);
assert.deepEqual(back('FavoritesTab'), ['back']);
assert.deepEqual(back('FavoritesTab', [], { history: false }), ['HomeTab']);
assert.deepEqual(back('MoreTab', ['MoreHome', 'Settings']), ['back']);
assert.deepEqual(back('ScheduleTab', ['LiveDetail'], { key: null, history: false }), ['HomeTab']);
for (const screen of ['LiveDetail', 'AutographDetail']) {
  assert.deepEqual(back('ScheduleTab', [screen], { from: 'home' }), ['back']);
  const direct = back('ScheduleTab', [screen]);
  assert.deepEqual(back('ScheduleTab', [screen], { from: 'map' }), direct);
  assert.deepEqual(back('ScheduleTab', [screen], { from: 'home', history: false }), direct);
}

for (const [tab, screens, list, params] of [
  ['HeadlinersTab', ['HeadlinerDetail'], 'HeadlinersMain'],
  ['Autographs', ['AutographDetail'], 'AutographsMain'],
  ['ScheduleTab', ['AutographDetail'], 'ScheduleMain', { view: 'autographs' }],
  ['ScheduleTab', ['FullSchedule'], 'ScheduleMain'],
  ['ScheduleTab', ['LiveDetail'], 'ScheduleMain'],
  ['MoreTab', ['FoodCourtDetail'], 'FoodCourtMain'],
  ['MoreTab', ['MoreHome', 'FoodCourtDetail'], 'FoodCourtMain'],
  ['MoreTab', ['MoreHome', 'HeadlinerDetail'], 'HeadlinersMain'],
]) {
  const key = tab + '-stack';
  for (const history of [false, true]) {
    assert.deepEqual(back(tab, screens, { key, history }), [
      { type: 'REPLACE', target: key, payload: { name: list, params } },
    ], tab + ' → ' + screens.join(' → '));
  }
}

// Leave the inactive stack mounted between menu visits, just as tabs do.
const options = routeNames => ({ routeNames, routeParamList: {}, routeGetIdList: {} });
const tabs = TabRouter({ backBehavior: 'history' });
const tabOptions = options(['HomeTab', 'ScheduleTab', 'MoreTab', 'HeadlinersTab']);
const more = StackRouter({});
const moreOptions = options(['MoreHome', 'PackingList', 'Settings', 'FoodCourtMain', 'FoodCourtDetail']);
let root = tabs.getInitialState(tabOptions);
let stack = more.getInitialState(moreOptions);
const navigate = (name, params) => {
  root = tabs.getStateForAction(root, CommonActions.navigate(name, params), tabOptions);
  const target = root.routes[root.index].params;
  if (name !== 'MoreTab') return;
  // useNavigationBuilder resets nested state for 'state' and pushes a route for 'screen'.
  const action = target.state
    ? CommonActions.reset(target.state)
    : CommonActions.navigate(target.screen, target.params);
  stack = more.getRehydratedState(more.getStateForAction(stack, action, moreOptions), moreOptions);
};
navigate('ScheduleTab');
for (const screen of ['PackingList', 'Settings', 'FoodCourtMain']) {
  openMoreSection({ navigate }, { screen });
  assert.equal(root.routes[root.index].name, 'MoreTab');
  assert.deepEqual(stack.routes.map(route => route.name), [screen]);
  if (screen === 'FoodCourtMain') {
    const detail = CommonActions.navigate('FoodCourtDetail', { vendorId: 'cafe' });
    stack = more.getStateForAction(stack, detail, moreOptions);
    stack = more.getStateForAction(stack, CommonActions.goBack(), moreOptions);
    assert.equal(stack.routes[stack.index].name, 'FoodCourtMain');
  }
  assert.equal(more.getStateForAction(stack, CommonActions.goBack(), moreOptions), null);
  root = tabs.getStateForAction(root, CommonActions.goBack(), tabOptions);
  assert.equal(root.routes[root.index].name, 'ScheduleTab');
}
// Home shortcuts must also work after the user has visited both nested tabs.
navigate('HeadlinersTab');
navigate('HomeTab');
const homeKey = root.routes[root.index].key;
const artists = StackRouter({});
const artistOptions = options(['HeadlinersMain', 'HeadlinerDetail']);
let artistStack = artists.getInitialState(artistOptions);
for (const headlinerId of ['first', 'another']) {
  openMoreSection({ navigate }, { screen: 'PackingList' });
  assert.deepEqual(stack.routes.map(route => route.name), ['PackingList']);
  assert.equal(more.getStateForAction(stack, CommonActions.goBack(), moreOptions), null);
  root = tabs.getStateForAction(root, CommonActions.goBack(), tabOptions);
  assert.equal(root.routes[root.index].key, homeKey);

  openHomeArtist({ navigate }, headlinerId);
  const active = root.routes[root.index];
  assert.equal(active.name, 'HeadlinersTab');
  assert.equal(root.history.at(-2).key, homeKey);
  const reset = CommonActions.reset(active.params.state);
  artistStack = artists.getRehydratedState(artists.getStateForAction(artistStack, reset, artistOptions), artistOptions);
  assert.deepEqual(artistStack.routes.map(route => route.name), ['HeadlinerDetail']);
  assert.deepEqual(artistStack.routes[0].params, { headlinerId });
  assert.equal(artists.getStateForAction(artistStack, CommonActions.goBack(), artistOptions), null);
  root = tabs.getStateForAction(root, CommonActions.goBack(), tabOptions);
  assert.equal(root.routes[root.index].key, homeKey);
}
console.log('PASS: screen back navigation, repeated More visits, direct links, nested history and Home shortcuts');
