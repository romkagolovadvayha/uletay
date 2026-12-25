import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import vm from 'node:vm';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';
import { require as requireTS } from 'tsx/cjs/api';
import { createVenueTestHost } from './venue-test-host.mjs';

const require = createRequire(import.meta.url);
const html = readFileSync(require('./prepare-venue.cjs').prepareVenue(), 'utf8');
assert.doesNotMatch(html, /id="flat"|venue-plan-|planFile|flatOnly/);
const exportRoot = process.argv[2];
// With an Expo export directory, also verify the packaged bytes and both
// Hermes bundles. Without it the test can run from a clean checkout.
if (exportRoot) {
  const { fileMetadata } = JSON.parse(readFileSync(join(exportRoot, 'metadata.json'), 'utf8'));
  for (const platform of ['android', 'ios']) {
    const { assets, bundle } = fileMetadata[platform];
    const venue = assets.filter(asset => asset.ext === 'html').some(asset =>
      readFileSync(join(exportRoot, ...asset.path.split(/[\\/]/))).equals(Buffer.from(html)));
    assert.ok(venue, platform + ' missing current map document');
    const binary = readFileSync(join(exportRoot, bundle));
    assert.ok(binary.includes('venue-scene'), platform + ' missing scene reference');
    assert.ok(!binary.includes('venue/plan.webp'), platform + ' still includes the old map image');
    assert.ok(!binary.includes('openfreemap.org'), platform + ' still refers to the old tile provider');
  }
}

// Use real React hooks and camera/venue code. The only mounted child is a mock
// WebView that forwards messages to the real HTML renderer without any network.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
const node = { addEventListener() {}, removeEventListener() {} };
const root = createRoot({ ...node, nodeType: 1, namespaceURI: 'http://www.w3.org/1999/xhtml', tagName: 'DIV', ownerDocument: node });
const tsModule = name => requireTS('../src/components/map/' + name, import.meta.url);
const { resolveMapData } = tsModule('map-data.web.ts');
const { festivalMap: config, mapZones: zones, mapPois: pois, mapPaths: paths } = resolveMapData({}, 'fallback');
let frame, reads = 0, assetText = html;
function WebView(props) {
  const instance = React.useRef({ sent: [] }).current;
  instance.props = props;
  React.useImperativeHandle(props.ref, () => ({
    postMessage(data) {
      instance.sent.push(JSON.parse(data));
      instance.host.commands.message({ data });
    },
  }));
  frame = instance;
  return null;
}
const mocks = {
  react: React, 'react-native': { StyleSheet: { create: s => s } }, 'react-native-webview': { WebView },
  'expo-asset': { Asset: { fromModule: id => ({ downloadAsync: async () => ({ localUri: id }) }) } },
  'expo-file-system': { File: class {
    constructor(uri) { this.uri = uri; }
    async text() { assert.equal(this.uri, 'file:///venue-scene.html'); reads++; return assetText; }
  } },
  '../../../public/venue-scene.html': 'file:///venue-scene.html',
  '../../hooks/useLatestRef': requireTS('../src/hooks/useLatestRef.ts', import.meta.url),
  './use-map-camera': tsModule('use-map-camera.ts'),
  './MapMotionConfig': { useMapMotion: () => ({ reduceMotion: true }) },
  './siteData': tsModule('siteData.ts'), './siteImages': tsModule('siteImages.ts'), './siteProjection': tsModule('siteProjection.ts'),
  '../../config/api': { resolveMediaUrl: () => undefined },
};
function load(name) {
  const output = ts.transpileModule(readFileSync('src/components/map/' + name, 'utf8'), {
    fileName: name, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  vm.runInNewContext(output, { exports, clearTimeout, setTimeout, require(id) {
    assert.ok(id in mocks, 'Unexpected dependency ' + id);
    return mocks[id];
  } });
  return exports;
}
mocks['./VenueFrame.native'] = load('VenueFrame.native.ts');
mocks['./useVenue'] = load('useVenue.ts');
const { FestivalMapView } = load('FestivalMapView.native.tsx');
for (const platform of ['ios', 'android']) {
  let api, picked, loaded = 0, errors = 0;
  const props = {
    key: platform, config, zones, paths, pois, filter: 'all', followUser: false,
    onMapReady: value => { api = value; }, onMapLoaded: () => loaded++, onMapLoadError: () => errors++,
    onZonePress: zone => { picked = zone.properties.id; },
  };
  const render = changes => act(async () => root.render(React.createElement(FestivalMapView, { ...props, ...changes })));
  const start = async () => {
    const owner = frame;
    owner.host = createVenueTestHost(owner.props.source.html, { platform, onMessage: event => owner.props.onMessage(event) });
    await owner.host.ready;
    owner.host.draw();
    assert.deepEqual(owner.host.events.map(e => e.type), ['ready', 'drawn']);
    assert.ok(owner.host.model?.children.some(mesh => mesh.isInstancedMesh), 'WebView drew the venue model');
    assert.ok(!owner.sent.some(message => message.type === 'plan'));
  };
  const gone = platform === 'ios' ? 'onContentProcessDidTerminate' : 'onRenderProcessGone';
  const before = reads;
  mocks['./VenueFrame.native'].preloadVenueDocument();
  mocks['./VenueFrame.native'].preloadVenueDocument();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads - before, 1, 'Opening the route starts one local read before the WebView mounts');
  await render();
  assert.ok(frame.props.onShouldStartLoadWithRequest({ url: 'about:blank' }));
  assert.ok(!frame.props.onShouldStartLoadWithRequest({ url: 'https://example.invalid/' }));
  frame.props.onMessage({ nativeEvent: { data: 'bad json' } });
  frame.props.onMessage({ nativeEvent: { data: 'null' } });
  const zone = zones.features.find(z => z.properties.bookingNumber === 296);
  const [lng, lat] = zone.geometry.coordinates[0][0];
  api.flyTo(lat, lng, 19);
  assert.equal(frame.sent.length, 0, 'Camera must wait for the ready handshake');
  await start();
  assert.deepEqual(frame.sent.map(p => p.type), ['clearImages', 'site', 'state', 'focus']);
  assert.equal(frame.sent[1].data.places.filter(p => p.group).length, 296);
  const marker = frame.host.visible().find(label => label.dataset.place === zone.properties.id);
  assert.ok(marker, 'Queued camera command exposes pitch 296');
  marker.handlers.click();
  assert.equal(picked, zone.properties.id);
  const model = frame.host.model;
  assert.ok(frame.host.camera.isPerspectiveCamera);
  await render({ viewMode: '2d' });
  frame.host.draw();
  assert.ok(frame.host.camera.isOrthographicCamera);
  assert.equal(frame.host.model, model, 'Top view must reuse the same model');
  await render({ viewMode: '3d' });
  frame.host.draw();
  assert.ok(frame.host.camera.isPerspectiveCamera);
  assert.equal(frame.host.model, model);

  const baseline = frame.sent.length;
  await render({ liveStages: {} });
  await render({ liveStages: {} });
  assert.equal(frame.sent.length, baseline, 'Empty schedule ticks do not wake the map');
  await render({ liveStages: { south: 'A', west: 'B' } });
  await render({ liveStages: { west: 'B', south: 'A' } });
  assert.equal(frame.sent.length, baseline + 1, 'Identical stage lineups only cross the bridge once');
  await render({ active: false });
  await render({ active: false, filter: 'autocamp', liveStages: { west: 'C' } });
  await render({ active: false, filter: 'autocamp', liveStages: { west: 'D' }, selectedZoneId: zone.properties.id });
  assert.deepEqual(frame.sent.slice(baseline + 1), [{type:'activity', active:false}], 'Pause once and defer hidden changes');
  await render({ filter: 'autocamp', liveStages: { west: 'D' }, selectedZoneId: zone.properties.id });
  assert.deepEqual(frame.sent.slice(baseline + 2).map(p => p.type), ['site', 'state', 'activity']);
  assert.equal(frame.sent.at(-3).data.filter, 'autocamp');
  assert.equal(frame.sent.at(-2).data.zone, zone.properties.id);
  assert.deepEqual(frame.sent.at(-2).data.live, { west: 'D' });
  assert.equal(frame.sent.at(-1).active, true, 'Resume after applying the latest state');
  await render();
  assert.deepEqual(frame.sent.at(-1).data.live, undefined, 'Ended performances are removed');
  const idle = frame.sent.length;
  await render({ active: false });
  await render();
  assert.deepEqual(frame.sent.slice(idle), [{type:'activity', active:false}, {type:'activity', active:true}],
    'No site or state replay when nothing changed while hidden');
  frame.host.draw();
  assert.equal(frame.host.model, model, 'Hiding and resuming retains the existing scene');
  const objectMessages = frame.sent.length;
  const venueObjects = { 1: { dx: 3, dz: -2, scale: 1.2, angle: 45, lift: 0 } };
  const editedConfig = { ...config, venueObjects };
  await render({ config: { ...config, venueObjects: {} } });
  await render({ config: editedConfig });
  await render({ config: editedConfig });
  assert.deepEqual(frame.sent.slice(objectMessages), [{type:'objects',data:venueObjects}],
    'A model-only change should not reload the atlas, site or camera');
  await render({ config: editedConfig, active: false });
  await render({ active: false });
  await render();
  assert.deepEqual(frame.sent.slice(objectMessages + 1),
    [{type:'activity',active:false}, {type:'objects',data:{}}, {type:'activity',active:true}],
    'Apply a reset made while hidden before showing the scene');
  const route = [[config.center.lng, config.center.lat], [lng, lat]];
  await render({ config: editedConfig, routeSegments: [{ kind: 'walk', coordinates: route }], userMarkers: [{ kind: 'car', coordinate: config.center }] });
  api.fitRoute(route, 216);
  const old = frame;
  await act(async () => old.props[gone]());
  assert.notEqual(frame, old, 'A terminated renderer needs a fresh native view');
  old.props.onMessage({ nativeEvent: { data: '{"type":"error"}' } });
  await start();
  assert.deepEqual(frame.sent.map(p => p.type), ['clearImages', 'site', 'objects', 'state', 'fit']);
  assert.deepEqual(frame.sent[2].data, venueObjects, 'Recovery restores object transforms before framing the route');
  assert.equal(frame.sent[3].data.routes.length, 1);
  assert.equal(frame.sent[3].data.saved[0].kind, 'car');
  assert.deepEqual(frame.sent.at(-1), old.sent.at(-1), 'Restore the active route camera after termination');
  await act(async () => frame.props[gone]());
  api.showFestival();
  await render({ active: false });
  await start();
  assert.deepEqual(frame.sent.map(p => p.type), ['activity', 'clearImages', 'site', 'state', 'home'],
    'A cold renderer can acknowledge its first frame even while hidden, with the latest camera');
  assert.equal(frame.sent[0].active, false);
  await render();
  assert.deepEqual(frame.sent.at(-1), {type:'activity',active:true});
  assert.equal(loaded, 3);
  assert.equal(errors, 0);
  assert.equal(reads - before, 1, 'Remount from memory without reading the asset again');
  await act(async () => frame.props[gone]());
  await act(async () => frame.props[gone]());
  assert.equal(errors, 1, 'Stop a repeated crash before the first frame and offer a manual retry');
  await render({ key: platform + '-no-webgl' });
  frame.host = createVenueTestHost(frame.props.source.html, {
    platform, webgl: false, onMessage: event => frame.props.onMessage(event),
  });
  await frame.host.ready;
  frame.host.draw();
  assert.deepEqual(frame.host.events.map(e => e.type), ['error'], 'No substitute scene without WebGL');
  assert.equal(errors, 2, 'The application receives a single renderer error');
  assert.equal(frame.sent.length, 0);
}
let failed = 0;
assetText = '<html>broken</html>';
await act(async () => root.render(React.createElement(FestivalMapView, {
  key: 'invalid', config, zones, paths, pois, filter: 'all', onMapLoadError: () => failed++,
})));
assert.equal(failed, 1, 'A damaged local asset must fail immediately');
await act(async () => root.unmount());
console.log('Native venue simulation passed: iOS and Android, single model in both views, 296 pitches, search, route recovery, crash guard, missing WebGL and damaged asset.' + (exportRoot ? ' Both export assets verified.' : ''));
