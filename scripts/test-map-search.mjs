import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Render the real shared search with lightweight host controls. Inject the
// query and activate the first result just as pressing Enter would.
let query = '';
let submit;
let selected;
const results = [];
const element = ({ children }) => React.createElement('div', {}, children);
const mocks = {
  react: { ...React, useState: () => [query, () => {}] },
  'react-native': {
    StyleSheet: { create: value => value }, Platform: { OS: 'web' },
    Text: element, ScrollView: element, View: element,
    TextInput: props => { submit = props.onSubmitEditing; return null; },
  },
  '../../theme/ios': { ios: {}, webStyle: value => value },
  '../../theme/spacing': { spacing: {} },
  '../../theme/colors': { colors: {} },
  '../../theme/typography': { typography: {} },
  '@expo/vector-icons': { Ionicons: element },
  '../MotionPressable': { MotionPressable: props => {
    if (props.accessibilityLabel !== 'Очистить поиск') results.push(props.accessibilityLabel);
    return null;
  } },
  '../../utils/map/layerStyles': { getPoiIconName: () => '', getZoneIconName: () => '' },
  '../../utils/map/poiData': { zonePoiCategory: () => null },
};
function load(file) {
  const module = { exports: {} };
  const { code } = transformSync(readFileSync(file, 'utf8'), { loader: 'tsx', format: 'cjs' });
  new Function('module', 'exports', 'require', code)(module, module.exports, key => mocks[key] ?? {});
  return module.exports;
}
mocks['../../utils/map/visit'] = load('src/utils/map/visit.ts');
const { MapSearchPanel } = load('src/components/map/map-search-panel.tsx');
const { mapZones: zones, mapPois: pois } = JSON.parse(readFileSync('src/data/festivalMapSnapshot.json', 'utf8'));

function search(text, expected) {
  query = text;
  submit = undefined;
  selected = undefined;
  results.length = 0;
  const select = feature => { selected = feature.properties; };
  renderToStaticMarkup(React.createElement(MapSearchPanel, {
    zones, pois, open: true, onSelectZone: select, onSelectPoi: select, onClose: () => {},
  }));
  assert.equal(results[0], expected, 'First result for ' + text);
  submit();
  assert.equal(selected?.name, expected, 'Enter on ' + text);
  return selected;
}
for (let number = 1; number <= 296; number++) {
  const place = search(String(number), 'Место автокемпинга №' + number);
  assert.equal(place.bookingNumber, number);
  assert.equal(place.parentZoneId, 'plan-2026-autocamp');
}
for (let number = 1; number <= 12; number++) {
  for (const prefix of ['A', 'А']) {
    const place = search(prefix + number, 'Место для автодома A' + number);
    assert.equal(place.parentZoneId, 'plan-2026-motorhomes');
  }
}
for (const key of ['№ 1', 'место 01', 'Место автокемпинга №1', 'автокемпинг 1']) {
  search(key, 'Место автокемпинга №1');
}
search('А13', undefined);
search('№ 297', undefined);
search('РЕН ТВ', 'Сцена РЕН ТВ');
console.log('Map search passed: all 296 pitches, A1–A12 on both keyboards, direct selection, aliases and out-of-range numbers.');
