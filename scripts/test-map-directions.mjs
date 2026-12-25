import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Render the real controls, but capture actions instead of opening a navigator
// or using the system clipboard.
const buttons = new Map(), links = [], copied = [];
const Platform = { OS: 'web' };
const element = ({ children }) => React.createElement('div', {}, children);
const mocks = {
  react: React,
  'react-native': {
    Platform, StyleSheet: { create: value => value }, Text: element, View: element,
    Linking: { canOpenURL: async () => true, openURL: url => links.push(url) },
  },
  '../../theme/ios': { ios: {}, webStyle: value => value },
  '../../theme/typography': { appFont: () => ({}), typography: {} },
  '../../theme/colors': { colors: {} }, '../../theme/spacing': { spacing: {} }, '../../theme/map': { mapColors: {} },
  '../MotionPressable': { MotionPressable: props => { buttons.set(props.accessibilityLabel, props.onPress); return null; } },
  '../../utils/openExternalUrl': { openExternalUrl: url => links.push(url) },
  '../../utils/map/transferInfo': { transferInfo: () => ({ outbound: [], inbound: [] }) },
  '../../utils/map/layerStyles': { getZoneIconName: () => '', ZONE_TYPE_LABELS: {} },
  '../../utils/map/zoneGeo': { zoneTargetPoint: () => null },
};
function load(file) {
  const module = { exports: {} };
  const { code } = transformSync(readFileSync(file, 'utf8'), { loader: 'tsx', format: 'cjs' });
  const browser = { clipboard: { writeText: text => copied.push(text) } };
  new Function('module', 'exports', 'require', 'navigator', code)(module, module.exports, key => mocks[key] ?? {}, browser);
  return module.exports;
}
mocks['../../utils/map/geo'] = load('src/utils/map/geo.ts');
const { MapDirectionsSheet } = load('src/components/map/MapDirectionsSheet.tsx');
const { MapZoneCard } = load('src/components/map/MapZoneCard.tsx');
const center = { lat: 56.609123, lng: 53.624321 };
const render = () => {
  buttons.clear();
  renderToStaticMarkup(React.createElement(MapDirectionsSheet, { center, rules: [], location: 'Въезд', year: 2027 }));
};
render();
assert.deepEqual([...buttons.keys()], ['Яндекс Карты', 'Google Карты', 'Скопировать координаты въезда']);
for (const click of buttons.values()) await click();
assert.equal(new URL(links[0]).searchParams.get('rtext'), '~56.609123,53.624321');
assert.equal(new URL(links[1]).searchParams.get('destination'), '56.609123,53.624321');
assert.deepEqual(copied, ['56.609123, 53.624321']);
for (const os of ['ios', 'android']) {
  Platform.OS = os;
  render();
  assert.deepEqual([...buttons.keys()], ['Яндекс Навигатор', 'Яндекс Карты', 'Другие карты']);
  for (const click of buttons.values()) await click();
  assert.match(links.at(-3), /^yandexnavi:/);
  assert.equal(links.at(-2), links[0]);
  assert.match(links.at(-1), os === 'ios' ? /^https:\/\/maps\.apple\.com\// : /^geo:/);
}
const { mapZones } = JSON.parse(readFileSync('public/api/data', 'utf8'));
const hotel = mapZones.features.find(zone => zone.properties.id === 'plan-2026-hotel');
const message = renderToStaticMarkup(React.createElement(MapZoneCard, { zone: hotel }));
assert.match(message, /Доступ ограничен/);
assert.doesNotMatch(message, /за сценой/);
console.log('Entrance links, web clipboard, native navigators and restricted zone information passed.');
