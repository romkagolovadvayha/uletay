import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import './test-map-directions.mjs';

const modules = new Map([
  ['react-native', 'export const Platform = {OS:"web"}; export const Linking = {};'],
  ['@react-navigation/native', 'export { getStateFromPath, getPathFromState } from "@react-navigation/core";'],
  ['expo-linking', 'export const createURL = path => "https://uletayapp.ru" + path; export const getInitialURL = async () => null; export const addEventListener = () => null;'],
  ['expo-notifications', 'export const getLastNotificationResponse = () => null; export const clearLastNotificationResponse = () => {}; export const addNotificationResponseReceivedListener = () => null;'],
  ['../utils/rustorePushNotifications', 'export const addRuStorePushOpenedListener = () => null; export const getInitialRuStorePushPath = async () => null;'],
]);
const bundle = await build({
  stdin: { contents: `
    export * from './src/navigation/linking';
    export * from './src/components/map/map-scene';
    export * from './src/utils/map/meeting';
    export * from './src/utils/map/transferInfo';
    export * from './src/utils/map/visit';
    export * from './src/utils/map/layerStyles';
    export * from './src/utils/map/poiData';
    export * from './src/utils/map/combinedRoute';
  `, resolveDir: process.cwd() },
  bundle: true, platform: 'node', write: false, format: 'cjs', define: { __DEV__: 'false' },
  plugins: [{ name: 'platform', setup(builder) {
    builder.onResolve({ filter: /.*/ }, ({ path }) => modules.has(path) ? { path, namespace: 'platform' } : undefined);
    builder.onLoad({ filter: /.*/, namespace: 'platform' }, ({ path }) => ({ contents: modules.get(path), resolveDir: process.cwd() }));
  } }],
});
const app = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), app, app.exports);
const { linking, meetingPath, readMeeting, buildSavedPlaces, pinPadding, getMapFilters, withOperationalPois, hasPreliminaryPlan,
  poiCoordinate, helpPoints, rememberHelpStart, takeHelpStart, matchesMapSearch, buildCombinedRouteToTarget } = app.exports;
const { mapZones, mapPaths, mapPois, festivalMap } = JSON.parse(await readFile('src/data/festivalMapSnapshot.json', 'utf8'));
const pois = withOperationalPois(mapZones, mapPois);
const hotel = mapZones.features.find(zone => zone.properties.id === 'plan-2026-hotel');
assert.ok(hotel?.properties.accessRestricted, 'Keep the hotel restricted until the organizer confirms access');
const oldHotelPin = { ...mapPois.features[0], properties: { ...mapPois.features[0].properties, id: 'zone-poi:' + hotel.properties.id } };
const restored = withOperationalPois(mapZones, { ...pois, features: [...pois.features, oldHotelPin] });
assert.deepEqual(restored, pois, 'Neither a new nor a previously cached pin can open a restricted zone');
assert.ok(!pois.features.some(poi => poi.properties.sourceZoneId === hotel.properties.id));
const parse = path => linking.getStateFromPath(path, linking.config);
const rules = [
  { id: 'publication-2027', label: 'Посещение', blocks: [{ title: 'Трансфер', paragraphs: ['История публикации'] }] },
  { id: 'travel', label: 'Поездка', blocks: [
    { title: 'Трансфер на фестиваль', paragraphs: ['Посадка у вокзала', ' '], items: ['13:00', '14:30'],
      link: { label: 'Расписание', url: 'https://example.org/timetable' } },
    { title: 'Обратная дорога', items: ['После концерта'], link: { label: 'Недоступно', url: 'https://example.org/hidden' } },
    { title: 'Трансфер с фестиваля', paragraphs: ['Две остановки'], link: { label: 'Логин', url: 'https://user:pass@example.org/' } },
    { title: 'Обратный рейс 2026', paragraphs: ['Другой сезон'] },
    { title: 'Трансфер', link: { label: 'Небезопасная схема', url: 'javascript:void(0)' } },
    { title: 'Трансфер', paragraphs: [' '] },
    { title: 'Дети', paragraphs: ['Не расписание рейсов'] },
  ] },
];
const linksAllowed = url => !url.endsWith('/hidden');
const { transferInfo } = app.exports;
const info = transferInfo(rules, 2027, linksAllowed);
assert.equal(info.outbound.length, 1);
assert.deepEqual(info.outbound[0].paragraphs, ['Посадка у вокзала']);
assert.deepEqual(info.outbound[0].items, ['13:00', '14:30']);
assert.equal(info.outbound[0].link.url, 'https://example.org/timetable');
assert.deepEqual(info.inbound.map(block => block.title), ['Обратная дорога', 'Трансфер с фестиваля']);
assert.ok(info.inbound.every(block => !block.link));
assert.deepEqual(transferInfo(rules, 2028, linksAllowed), { outbound: [], inbound: [] });
assert.deepEqual(transferInfo(rules.slice(1), 2027, linksAllowed), { outbound: [], inbound: [] });
assert.deepEqual(transferInfo([], 2027, linksAllowed), { outbound: [], inbound: [] });
const print = state => linking.getPathFromState(state, linking.config);
const meeting = { coordinate: { lat: 56.6089, lng: 53.6233 }, date: '2027-07-09', time: '18:30' };
const state = parse(meetingPath(meeting));
assert.equal(state.routes[0].name, 'MapTab');
const { meet, at } = parse(print(state)).routes[0].params;
assert.deepEqual(readMeeting(meet, at, festivalMap, [meeting.date]), meeting);
for (const [where, when] of [[meet, '2027-07-09T24:00'], ['90,0', at], [meet, '2027-07-08T11:00'],
  [null, at], [[meet], at], ['NaN,0', at], [meet, '2027-07-09T12:60']]) {
  assert.equal(readMeeting(where, when, festivalMap, [meeting.date]), null);
}
const saved = [{ kind: 'car', coordinate: festivalMap.center }];
const displayed = buildSavedPlaces(saved, meeting.coordinate);
assert.equal(saved.length, 1);
assert.equal(displayed.features.length, 2);
assert.equal(displayed.features[1].properties.label, 'Место встречи');
for (const height of [320, 600, 860]) {
  const { top, bottom } = pinPadding(height, 360);
  assert.ok(top + bottom < height && bottom > top);
}
assert.deepEqual(displayed.features[1].geometry.coordinates, [meeting.coordinate.lng, meeting.coordinate.lat]);
assert.equal(parse('/map/test?routeTo=false').routes[0].params.routeTo, false);
assert.equal(parse('/map?directions=true').routes[0].params.directions, true);
assert.equal(parse('/map?category=water').routes[0].params.category, 'water');
assert.equal(parse('/schedule?view=plan&compare=a%2Cb').routes[0].state.routes[0].params.compare, 'a,b');
assert.deepEqual(getMapFilters(mapZones, pois).slice(0, 5).map(item => item.id), ['all','water','toilet','medical','foodcourt']);
assert.equal(hasPreliminaryPlan(2027, mapZones, pois), true);
assert.equal(hasPreliminaryPlan(2026, mapZones, pois), false);
assert.equal(hasPreliminaryPlan(2027), false);
const noFix = helpPoints(pois, 'medical');
assert.ok(noFix.length > 1 && noFix.every(item => item.distance === null));
assert.ok(noFix.every(({ poi }) => matchesMapSearch(poi.properties, 'medical', 'медпункт')));
const closed = { ...noFix[0].poi, properties: { ...noFix[0].poi.properties, status: 'closed' } };
assert.equal(helpPoints({ features: [closed] }, 'medical').length, 0);
const token = rememberHelpStart(meeting.coordinate);
assert.equal(takeHelpStart('unknown'), null);
assert.deepEqual(takeHelpStart(token), meeting.coordinate);
assert.equal(takeHelpStart(token), null);
const stages = pois.features.filter(item => item.properties.category === 'stage');
assert.ok(stages.length >= 3);
for (const stage of stages) {
  const landmark = { point: poiCoordinate(stage, mapZones), name: stage.properties.name };
  for (const category of ['medical', 'security']) {
    const points = helpPoints(pois, category, landmark.point);
    assert.ok(points.length > 0 && points.every((item, i) => !i || item.distance >= points[i - 1].distance));
    const { poi } = points[0];
    const route = await buildCombinedRouteToTarget({
      landmark, target: poiCoordinate(poi, mapZones), targetName: poi.properties.name, userLocation: null,
      mapConfig: festivalMap, mapPaths, mapZones, mapPois: pois,
    });
    assert.ok(route?.summary.startsWith(landmark.name + ' → '), landmark.name + ' to ' + category);
    assert.deepEqual(route.segments.map(item => item.kind), ['internal']);
  }
}
console.log('Meeting links and markers, map filters, manual help points, and walking routes from all stages passed.');
