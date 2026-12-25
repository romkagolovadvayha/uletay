import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

const origin = 'https://uletay.example';
const scene = '/venue-scene.html';
const source = readFileSync('public/sw.js', 'utf8');
const files = new Map([
  ['/', 'app shell'],
  ['/_expo/static/js/web/index-123456789abcdef0.js', 'index'],
  ['/_expo/static/js/web/FestivalMapScreen-123456789abcdef0.js', 'map screen'],
  [scene, '<canvas id="field"></canvas><div id="labels"></div>'],
]);
// Optionally replay a complete export without modifying any of its files.
if (process.env.SW_TEST_DIST) {
  const dist = process.env.SW_TEST_DIST;
  const exported = readFileSync(path.join(dist, 'sw.js'), 'utf8');
  const assets = JSON.parse(/const PRECACHE_ASSETS = (.+);/.exec(exported)[1]);
  assert.ok(assets.includes(scene));
  assert.doesNotMatch(readFileSync(path.join(dist, scene), 'utf8'), /id="flat"|venue-plan-|planFile|flatOnly/);
  assert.ok(!assets.some(name => name.startsWith('/venue-plan-')), 'Only the model belongs in the map cache');
  files.clear();
  for (const name of ['/', ...assets]) {
    files.set(name, readFileSync(path.join(dist, name === '/' ? 'index.html' : name)));
  }
}
const chunk = [...files.keys()].find(name => name.includes('/FestivalMapScreen-'));
assert.ok(chunk, 'Map route is part of the offline download');

// Exercise the same manifest generator used by the release process.
function prepare() {
  const tmp = path.resolve('tmp');
  mkdirSync(tmp, { recursive: true });
  const dir = mkdtempSync(path.join(tmp, 'sw-map-test-'));
  try {
    for (const folder of ['fonts', 'assets', '_expo']) mkdirSync(path.join(dir, folder));
    for (const [name, contents] of files) {
      const target = path.join(dir, name === '/' ? 'index.html' : name);
      assert.ok(target.startsWith(dir + path.sep));
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, contents);
    }
    writeFileSync(path.join(dir, 'sw.js'), source);
    execFileSync(process.execPath, ['scripts/prepare-offline-shell.mjs'], { env: { ...process.env, DIST_DIR: dir } });
    return readFileSync(path.join(dir, 'sw.js'), 'utf8');
  } finally {
    assert.equal(path.dirname(path.resolve(dir)), tmp);
    rmSync(dir, { recursive: true, force: true });
  }
}

let online = true;
let sceneRequests = 0;
const key = input => new URL(input.url ?? input, origin).pathname;
async function fetchFile(input, init) {
  const name = key(input);
  if (name === scene) sceneRequests++;
  if (!online || !files.has(name)) throw new Error('offline');
  const file = files.get(name);
  const integrity = init?.integrity ?? input.integrity;
  if (integrity && integrity !== 'sha256-' + createHash('sha256').update(file).digest('base64')) {
    throw new Error('integrity mismatch');
  }
  return new Response(file);
}

const stores = new Map();
const caches = {
  keys: async () => [...stores.keys()],
  delete: async name => stores.delete(name),
  match: async (input, {cacheName} = {}) => stores.get(cacheName)?.get(key(input))?.clone(),
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async addAll(inputs) {
        // Cache.addAll is atomic. A failed update cannot publish a partial shell.
        const responses = await Promise.all(inputs.map(input => fetchFile(input)));
        inputs.forEach((input, i) => store.set(key(input), responses[i]));
      },
      keys: async () => [...store.keys()].map(name => new Request(origin + name)),
      match: async input => store.get(key(input))?.clone(),
      put: async (input, response) => store.set(key(input), response),
    };
  },
};

const { outputFiles } = await build({
  entryPoints: ['src/utils/festivalOffline.ts'], bundle: true, platform: 'node', format: 'cjs', write: false,
});
function worker(script) {
  const handlers = {};
  const self = {
    location: new URL(origin), clients: { async claim() {} }, async skipWaiting() {},
    addEventListener(type, handler) { handlers[type] = handler; },
  };
  runInNewContext(script, { self, caches, fetch: fetchFile, URL, Request, Response });
  async function dispatch(type, options = {}) {
    const pending = [];
    handlers[type]({ ...options, waitUntil: work => pending.push(work), respondWith: work => pending.push(work) });
    return (await Promise.all(pending))[0];
  }
  const controller = { postMessage: (data, ports) => dispatch('message', { data, ports }) };
  const module = { exports: {} };
  runInNewContext(outputFiles[0].text, {
    module, navigator: { serviceWorker: {controller} }, MessageChannel, setTimeout, clearTimeout,
  });
  return {
    dispatch, saved: module.exports.isBrowserShellSaved,
    async get(name) {
      const request = new Request(origin + name, { credentials: 'omit', redirect: 'error' });
      if (name === '/map') Object.defineProperty(request, 'mode', { value: 'navigate' });
      return dispatch('fetch', { request });
    },
  };
}

async function checkPreload(shell, expected) {
  const bundle = await build({
    entryPoints: ['src/components/map/VenueFrame.ts'], bundle: true, platform: 'browser', format: 'cjs', write: false,
  });
  const module = { exports: {} };
  let requests = 0;
  runInNewContext(bundle.outputFiles[0].text, {
    module, AbortController, clearTimeout,
    window: { setTimeout, addEventListener() {}, removeEventListener() {} },
    fetch(url) {
      assert.equal(url, scene);
      requests++;
      return requests === 1 ? Promise.resolve(new Response('maintenance page')) : shell.get(url);
    },
  });
  const { preloadVenueDocument, loadVenueFrame } = module.exports;
  assert.equal(requests, 0, 'Loading navigation alone does not fetch the map');
  const frame = { current: null };
  const mount = () => new Promise((resolve, reject) => {
    const stop = loadVenueFrame(frame, html => { stop(); resolve(html); }, () => {}, () => { stop(); reject(Error('bad scene')); });
  });
  preloadVenueDocument();
  assert.equal(requests, 1, 'The asset starts before mounting the iframe');
  await assert.rejects(mount(), /bad scene/);
  preloadVenueDocument();
  const unmount = loadVenueFrame(frame, assert.fail, assert.fail, assert.fail);
  unmount();
  assert.equal(await mount(), expected, 'An offline retry recovers from an invalid response');
  assert.equal(await mount(), expected);
  assert.equal(requests, 2, 'Remounts share both the in-flight request and the resolved HTML');
}

const first = worker(prepare());
await first.dispatch('install');
await first.dispatch('activate');
assert.equal(await first.saved(), true);
const initial = files.get(scene).toString();
online = false;
await checkPreload(first, initial);
assert.equal(await (await first.get('/map')).text(), files.get('/').toString());
assert.equal(await (await first.get(chunk)).text(), files.get(chunk).toString());
assert.equal(await (await first.get(scene)).text(), initial);
online = true;
files.set(scene, 'scene v2');
assert.equal(await (await first.get(scene)).text(), initial);
assert.equal(sceneRequests, 1, 'Reopening the map must not re-download the model or mix releases');

const second = worker(prepare());
files.set(scene, 'maintenance page');
await assert.rejects(second.dispatch('install'), /integrity mismatch/);
assert.equal(await first.saved(), true, 'An incomplete update does not obscure the active shell');
online = false;
assert.equal(await (await first.get(scene)).text(), initial);
online = true;
files.set(scene, 'scene v2');
await second.dispatch('install');
await second.dispatch('activate');
online = false;
assert.equal(await (await second.get(scene)).text(), 'scene v2');
const active = [...stores.values()].at(-1);
active.delete(scene);
assert.equal(await second.saved(), false);
assert.equal((await second.get(scene)).type, 'error', 'No fallback to the app shell or an obsolete renderer');
online = true;
files.set(scene, 'wrong version');
assert.equal((await second.get(scene)).type, 'error');
assert.equal(await second.saved(), false);
files.set(scene, 'scene v2');
assert.equal(await (await second.get(scene)).text(), 'scene v2');
assert.equal(await second.saved(), true);
active.delete(chunk);
assert.equal(await second.saved(), false, 'A scene alone cannot start the map screen');
console.log(`Offline map: ${files.size} assets, first install, cold offline route, upgrade, bad response and eviction recovery OK`);
