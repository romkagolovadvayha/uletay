import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import opentype from 'opentype.js';
import { getHomeTemperatureStyle, homeHero } from '../src/theme/homeHero.ts';

function loadModule(path, require) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { code } = transformSync(source, { loader: 'ts', format: 'cjs' });
  const module = { exports: {} };
  runInNewContext(code, { module, require, __DEV__: false });
  return module.exports;
}

function typography(OS) {
  return loadModule('../src/theme/typography.ts', name => {
    assert.equal(name, 'react-native');
    return { Platform: { OS } };
  });
}

// Collect the actual alias → asset mapping handed to Expo at startup.
const assets = new Map();
const { useAppFonts } = loadModule('../src/hooks/useAppFonts.ts', name => {
  if (name === '@expo/vector-icons') return { Ionicons: { font: {} } };
  if (name === 'react') return { useState: state => [state, () => {}], useEffect: run => run() };
  if (name === 'expo-font') return { loadAsync: async (alias, file) => assets.set(alias, file) };
  assert.match(name, /\.ttf$/);
  return new URL(name, new URL('../src/hooks/useAppFonts.ts', import.meta.url));
});
useAppFonts();

const ios = typography('ios'), android = typography('android'), web = typography('web');
const names = new Set();
const sample = '-8° Удмуртия, с. Лагуново · 7–11 июля 2027';
function checkFace(alias, weight) {
  assert(assets.has(alias), 'Missing Expo registration for ' + alias);
  const face = opentype.parse(Uint8Array.from(readFileSync(assets.get(alias))).buffer);
  const name = face.names.windows.postScriptName.en;
  assert(name && !names.has(name), 'Missing or duplicate iOS PostScript name for ' + alias);
  names.add(name);
  assert.equal(face.tables.os2.usWeightClass, weight, alias);
  for (const char of new Set(sample + sample.toUpperCase())) {
    assert(face.charToGlyphIndex(char) > 0, alias + ' missing ' + char);
  }
}

const weights = { regular: 400, medium: 500, semiBold: 600, bold: 700, extraBold: 800, black: 900 };
for (const [key, weight] of Object.entries(weights)) {
  const style = ios.appFont(key);
  assert.equal(web.appFont(key).fontWeight, String(weight));
  assert.equal(style.fontWeight, web.appFont(key).fontWeight);
  assert.equal(android.appFont(key).fontFamily, style.fontFamily);
  assert.equal(android.appFont(key).fontWeight, 'normal');
  checkFace(style.fontFamily, weight);
}
checkFace(ios.typography.screenTitle.fontFamily, 900);
assert.equal(assets.size, names.size);
assert.equal(homeHero.temperature.weight, ios.appFont('bold').fontWeight);
assert.equal(homeHero.eyebrow.weight, ios.appFont('bold').fontWeight);
assert.deepEqual([359, 360, 390, 767, 768].map(width => getHomeTemperatureStyle(width).fontSize), [28, 34, 34, 34, 36]);
console.log('Font checks passed for web, iOS and Android. All seven static faces have distinct names and cover the home text.');
