import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

// Drive the actual screen hooks with a controllable route service and clock.
function load(file, dependencies) {
  const { code } = transformSync(readFileSync(file, 'utf8'), { loader: 'tsx', format: 'cjs' });
  const module = { exports: {} };
  const require = name => {
    if (name === 'react') return React;
    assert.ok(name in dependencies, 'Unexpected import ' + name);
    return dependencies[name];
  };
  new Function('module', 'require', 'setTimeout', 'clearTimeout', code)(module, require, schedule, id => timers.delete(id));
  return module.exports;
}

const timers = new Map();
function schedule(callback, delay) {
  timers.set(callback, delay);
  return callback;
}
function fire(delay) {
  const timer = [...timers.keys()].find(callback => timers.get(callback) === delay);
  assert.ok(timer, 'Missing timer ' + delay);
  timers.delete(timer);
  timer();
}

const requests = [];
function buildCombinedRouteToTarget(options) {
  const result = Promise.withResolvers();
  requests.push({ ...result, options });
  return result.promise;
}
const { useMapRoute } = load('src/hooks/useMapRoute.ts', {
  '../utils/map/combinedRoute': { buildCombinedRouteToTarget },
});
const { useMapLoading } = load('src/components/map/MapLoadBoundary.tsx', {
  'react-native': { StyleSheet: { create: styles => styles } },
  '../../theme/colors': { colors: {} }, '../../theme/spacing': { spacing: {} },
  '../../theme/typography': { typography: {} }, '../MotionPressable': {},
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
const node = { addEventListener() {}, removeEventListener() {} };
const root = createRoot({ ...node, ownerDocument: node, nodeType: 1, tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml' });
const events = [];
const location = { lat: 56.6089, lng: 53.6233 };
const options = {
  data: {}, location,
  onReady: id => events.push(['ready', id]),
  onRestoreZone: id => events.push(['restore', id]),
};
let loading, route;
function Harness({ active }) {
  loading = useMapLoading(active);
  route = useMapRoute(options);
  return null;
}
const mount = active => act(async () => root.render(React.createElement(Harness, { active })));
await mount(false);
assert.equal(timers.size, 0);
await mount(true);
assert.deepEqual([...timers.values()], [30000]);
await mount(false);
assert.equal(timers.size, 0);
await mount(true);
await act(async () => fire(30000));
assert.ok(loading.failure);
await act(async () => loading.ready());
assert.ok(loading.loaded && !loading.failure, 'A late first frame clears the timeout');
await act(async () => loading.fail('GPU unavailable'));
assert.equal(loading.failure.message, 'GPU unavailable');
await act(async () => loading.retry());
assert.equal(loading.attempt, 1);
assert.equal(loading.loaded, false);
assert.equal(loading.failure, null);
assert.deepEqual([...timers.values()], [30000]);
await act(async () => loading.ready());
assert.equal(timers.size, 0);

const target = { point: { lat: 56.609, lng: 53.624 }, name: 'Сцена', zoneId: 'stage' };
const result = { segments: [{ kind: 'external' }, { kind: 'internal' }] };
async function begin(start) {
  await act(async () => { void route.runRoute(target, start); });
  assert.ok(route.routing && !route.activeRoute);
  await act(async () => fire(0));
  return requests.at(-1);
}

await act(async () => {
  void route.runRoute(target);
  route.clearRoute();
  fire(0);
});
assert.equal(requests.length, 0, 'Cancelling before the first paint avoids route computation');

const gps = await begin();
assert.equal(gps.options.userLocation, location);
assert.equal(gps.options.landmark, undefined);
const entrance = await begin(null);
assert.equal(entrance.options.userLocation, null);
assert.equal(entrance.options.landmark, undefined);
await act(async () => gps.resolve(result));
assert.ok(route.routing && !route.activeRoute, 'An older result cannot finish a newer request');
await act(async () => entrance.resolve(result));
assert.equal(route.activeRoute, result);
assert.equal(route.destination, target);
assert.deepEqual(route.displaySegments, [{ kind: 'internal' }]);
assert.deepEqual(events, [['ready', 'stage']]);

const landmark = { point: location, name: 'Моя палатка' };
const fromTent = await begin(landmark);
assert.equal(fromTent.options.landmark, landmark);
assert.equal(fromTent.options.userLocation, null);
await act(async () => fromTent.resolve(null));
assert.ok(route.routeError && !route.routing);
assert.equal(route.routeStart, landmark);
assert.deepEqual(events.at(-1), ['restore', 'stage']);
const cancelled = await begin();
await act(async () => route.clearRoute());
await act(async () => cancelled.reject(new Error('Late error')));
assert.equal(route.routeError, null);
assert.equal(route.routeStart, undefined);
assert.equal(events.length, 2);
const failed = await begin();
await act(async () => failed.reject(new Error('Offline')));
assert.ok(route.routeError && !route.routing);
assert.deepEqual(events[2], ['restore', 'stage']);
await act(async () => root.unmount());
assert.equal(timers.size, 0);
console.log('Map workflow: background, load timeout, recovery, retry, GPS, entrance, landmark, overlapping routes and cancellation passed.');
