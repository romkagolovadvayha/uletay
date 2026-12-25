import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

const bundle = await build({ entryPoints: ['src/api/chatStore.ts'], bundle: true, platform: 'node', format: 'cjs', write: false, plugins: [{ name: 'chat-test', setup(api) {
  api.onResolve({ filter: /^\.\/apiFetch$/ }, () => ({ path: 'api', namespace: 'chat-test' }));
  api.onLoad({ filter: /.*/, namespace: 'chat-test' }, () => ({ contents: 'export const apiFetch=()=>{throw new Error("Unexpected real request")};' }));
} }] });
const module = { exports: {} };
runInNewContext(bundle.outputFiles[0].text, { module, exports: module.exports, console, Error, Date, Promise });
const { createChatStore } = module.exports;
const message = (id, extra = {}) => ({ id, userId: 1, name: 'Участник', avatar: null, text: `Сообщение ${id}`, deleted: false, createdAt: '2026-11-30T08:00:00Z', reply: null, ...extra });
const page = (ids, hasMore = false, removed = []) => Response.json({ messages: ids.map(id => typeof id === 'number' ? message(id) : id), hasMore, removed });
function deferred() { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; }
const ids = f => Array.from(f.state().messages, row => row.id);
function fixture() {
  let time = 1_000_000, respond = () => page([10, 11], true);
  const calls = [];
  const store = createChatStore({ now: () => time, request: async (path, init) => { calls.push({ path, init }); return respond(path); } });
  return { store, calls, state: store.getSnapshot, respond: value => { respond = value; }, advance: (ms = 4001) => { time += ms; } };
}
const checks = [];
async function check(name, fn) { await fn(); checks.push(name); console.log('PASS ' + name); }

await check('Background preload and screen entry share one request and one ready snapshot', async () => {
  const f = fixture(), hold = deferred(); f.respond(() => hold.promise);
  const first = f.store.refresh(), second = f.store.refresh(); assert.equal(f.calls.length, 1);
  hold.resolve(page([10, 11], true)); await Promise.all([first, second]);
  assert.equal(f.state().loading, false); assert.equal(f.state().loaded, true); assert.equal(f.state().hasMore, true);
  await f.store.refresh(); assert.equal(f.calls.length, 1); assert.deepEqual(ids(f), [10, 11]);
});
await check('Empty initial pages settle and subsequent polls discover the first message', async () => {
  const f = fixture(); f.respond(() => page([])); await f.store.refresh();
  assert.equal(f.state().loaded, true); assert.equal(f.state().loading, false); assert.deepEqual(ids(f), []);
  f.advance(); f.respond(() => page([1])); await f.store.refresh(); assert.deepEqual(ids(f), [1]);
});
await check('SSE and own messages never skip earlier unseen messages in the HTTP cursor', async () => {
  const f = fixture(); await f.store.refresh();
  f.store.ingest(message(15)); const hold = deferred(); f.respond(() => hold.promise); f.advance();
  const loading = f.store.refresh(); assert.equal(f.calls.at(-1).path, '/chat/messages?after=11');
  f.store.ingest(message(16)); hold.resolve(page([12, 13, 14, 15])); await loading;
  assert.deepEqual(ids(f), [10, 11, 12, 13, 14, 15, 16]);
  f.advance(); f.respond(() => page([16])); await f.store.refresh(); assert.equal(f.calls.at(-1).path, '/chat/messages?after=15');
  assert.equal(ids(f).filter(id => id === 16).length, 1);
});
await check('Catch-up drains multiple tail pages without overwriting older pagination', async () => {
  const f = fixture(); await f.store.refresh(); f.advance();
  f.respond(path => path.endsWith('11') ? page([12, 13], true) : page([14], false));
  await f.store.refresh(); assert.deepEqual(ids(f), [10, 11, 12, 13, 14]); assert.equal(f.state().hasMore, true);
  assert.deepEqual(f.calls.slice(-2).map(call => call.path), ['/chat/messages?after=11', '/chat/messages?after=13']);
});
await check('Deletes remove rows and quotes and cannot be restored by stale pages or events', async () => {
  const f = fixture(); await f.store.refresh(); f.store.ingest(message(12, { reply: { id: 10, name: 'Участник', text: 'Старый текст' } }));
  const hold = deferred(); f.respond(() => hold.promise); f.advance(); const loading = f.store.refresh();
  f.store.remove(10); assert.deepEqual(ids(f), [11, 12]); assert.equal(f.state().messages.at(-1).reply, null);
  hold.resolve(page([message(12, { reply: { id: 10, name: 'Участник', text: 'Старый текст' } })])); await loading;
  f.store.ingest(message(10)); assert.deepEqual(ids(f), [11, 12]);
  assert.equal(f.state().messages.at(-1).reply, null);
  f.store.ingest(message(13, { deleted: true, text: '' })); f.store.ingest(message(14, { reply: { id: 13, name: 'Участник', text: 'Скрыть' } }));
  assert.deepEqual(ids(f), [11, 12, 14]); assert.equal(f.state().messages.at(-1).reply, null);
});
await check('Initial and full reloads omit legacy tombstones without leaving empty message bubbles', async () => {
  const f = fixture(); f.respond(() => page([message(8, { deleted: true, text: '' }), message(9, { deleted: true, text: 'Old cached body' }), 10]));
  await f.store.refresh(); assert.deepEqual(ids(f), [10]);
  f.store.remove(10); assert.deepEqual(ids(f), []);
  f.respond(() => page([7])); await f.store.refresh(true); assert.equal(f.calls.at(-1).path, '/chat/messages'); assert.deepEqual(ids(f), [7]);
});
await check('Visible history hides legacy deletion flags while preserving real messages and blocked-user rules', async () => {
  const code = ts.transpileModule(await readFile('shared/chat-safety.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} }; runInNewContext(code, { module, exports: module.exports });
  const visible = module.exports.visibleChatMessages;
  const rows = [message(1, { deleted: true }), message(2, { text: 'Сообщение удалено' }), message(3, { userId: 9 }), message(4, { reply: { id: 3, userId: 9, name: 'Автор', text: 'Цитата' } })];
  assert.deepEqual(Array.from(visible(rows, []), row => row.id), [2, 3, 4]);
  assert.deepEqual(Array.from(visible(rows, [9]), row => row.id), [2, 4]); assert.equal(visible(rows, [9]).at(-1).reply, null);
});
await check('Chat opens with storage disabled, explains hidden messages and counts only visible new posts', async () => {
  const stubs = {
    '../components/ScreenHeader': 'export const ScreenHeader=({children})=>children;',
    '../components/LiquidDialog': 'export const LiquidDialog=()=>null;',
    '../components/DeferredIonicons': 'export const DeferredIonicons=()=>null;',
    '../hooks/useChatMessages': 'export const useChatMessages=()=>({messages:window.rows,loaded:true,focused:true});',
    '../navigation/ChatReturn': 'export const goBackFromChat=()=>{};',
    '../api/chatStore': 'export const chatStore={};',
    '../api/apiFetch': 'export const apiFetch=()=>{throw Error("Unexpected request")};',
    '../config/api': 'export const API_BASE_URL="/api";',
    '../context/CommunityAuthContext.web': 'export const useWebCommunityAuth=()=>({session:null});',
    '@react-native-async-storage/async-storage': 'export default {};',
  };
  const result = await build({
    stdin: { contents: "export {ChatScreen} from './src/screens/ChatScreen.web'; export {countUnreadMessages} from './src/utils/chatReadCursor';", resolveDir: process.cwd() },
    external: ['react'], bundle: true, write: false, platform: 'node', format: 'cjs',
    plugins: [{ name: 'chat-view', setup(api) {
      api.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(stubs,path) ? { path, namespace: 'fixture' } : undefined);
      api.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: stubs[path] }));
    } }],
  });
  const module = { exports: {} };
  const window = { rows: [message(5)], location: { search: '' } };
  const localStorage = { getItem() { throw new Error('Storage denied'); } };
  runInNewContext(result.outputFiles[0].text, { module, window, localStorage, URLSearchParams, require(name) {
    if (name === 'react/jsx-runtime') return jsxRuntime;
    assert.equal(name, 'react');
    return React;
  } });
  const { ChatScreen, countUnreadMessages } = module.exports;
  const render = () => renderToStaticMarkup(React.createElement(ChatScreen));
  assert.match(render(), /Сообщение 5/);
  localStorage.getItem = key => key === 'uletay.chat.hidden-users.v1' ? '[1]' : null;
  const hidden = render();
  assert.match(hidden, /Сообщения скрыты/);
  assert.match(hidden, /Разблокировать всех/);
  assert.doesNotMatch(hidden, /Сообщение 5/);
  const unread = () => countUnreadMessages(window.rows, 4, new Set([1]), 9);
  assert.equal(unread(), 0);
  window.rows.push(message(6, {userId: 9}), message(7, {userId: 8, deleted: true}), message(8, {userId: 2}));
  assert.equal(unread(), 1);
  assert.doesNotMatch(render(), /Сообщения скрыты/);
  window.rows = [];
  assert.match(render(), /Здесь собираются свои/);
});
await check('Older history is deduplicated and independent of simultaneous new messages', async () => {
  const f = fixture(); const stop = f.store.watch(); await f.store.refresh();
  const hold = deferred(); f.respond(() => hold.promise); const a = f.store.loadOlder(), b = f.store.loadOlder();
  assert.equal(f.calls.filter(call => call.path.includes('before')).length, 1); assert.equal(f.state().loadingOlder, true);
  f.store.ingest(message(12)); hold.resolve(page([8, 9], false, [10])); await Promise.all([a, b]);
  assert.deepEqual(ids(f), [8, 9, 11, 12]); assert.equal(f.state().hasMore, false); assert.equal(f.state().loadingOlder, false);
  assert.equal(f.state().messages.find(row => row.id === 10), undefined); stop();
});
await check('Background cache is bounded while active readers can load and retain older history', async () => {
  const f = fixture(); await f.store.refresh();
  for (let id = 12; id <= 230; id++) f.store.ingest(message(id));
  assert.equal(f.state().messages.length, 200); assert.equal(ids(f)[0], 31);
  const stop = f.store.watch(); f.respond(() => page(Array.from({ length: 30 }, (_, i) => i + 1), false)); await f.store.loadOlder();
  assert.equal(f.state().messages.length, 230); stop(); stop(); assert.equal(f.state().messages.length, 200); assert.equal(f.state().hasMore, true);
});
await check('Network and pagination failures keep cached messages and recover without a loading screen', async () => {
  const f = fixture(); await f.store.refresh(); const before = f.state().messages;
  f.respond(() => { throw new Error('Нет сети'); }); f.advance(); await f.store.refresh();
  assert.equal(f.state().messages, before); assert.equal(f.state().loading, false); assert.equal(f.state().error, 'Нет сети');
  await f.store.loadOlder(); assert.equal(f.state().loadingOlder, false); assert.equal(f.state().messages, before);
  f.respond(() => page([12])); await f.store.refresh(true); assert.equal(f.state().error, ''); assert.deepEqual(ids(f), [10, 11, 12]);
});
await check('Late requests cannot restore content after an account deletion resets the cache', async () => {
  const f = fixture(), hold = deferred(); f.respond(() => hold.promise); const old = f.store.refresh(); f.store.clear();
  f.respond(() => page([20])); await f.store.refresh(); hold.resolve(page([10])); await old; assert.deepEqual(ids(f), [20]);
});
await check('Resuming after a long absence reloads recent content and preserves a concurrently arriving message', async () => {
  const f = fixture(); await f.store.refresh(); f.advance(6 * 60_000);
  const hold = deferred(); f.respond(() => hold.promise); const pending = f.store.refresh();
  assert.equal(f.calls.at(-1).path, '/chat/messages'); f.store.ingest(message(21)); hold.resolve(page([20])); await pending;
  assert.deepEqual(ids(f), [20, 21]);
});
await check('An empty full reload clears old content and late older pages cannot restore discarded history', async () => {
  const f = fixture(); const stop = f.store.watch(); await f.store.refresh();
  const hold = deferred(); f.respond(() => hold.promise); const older = f.store.loadOlder();
  f.advance(6 * 60_000); f.respond(() => page([])); await f.store.refresh(); assert.deepEqual(ids(f), []);
  hold.resolve(page([1, 2], true)); await older; assert.deepEqual(ids(f), []); assert.equal(f.state().hasMore, false); stop();
});
await check('Malformed responses and events cannot replace a valid cache', async () => {
  const f = fixture(); await f.store.refresh();
  f.store.ingest({ id: 99, text: 'Неверное событие' }); assert.deepEqual(ids(f), [10, 11]);
  f.respond(() => Response.json({ messages: [{}], hasMore: false })); f.advance(); await f.store.refresh();
  assert.deepEqual(ids(f), [10, 11]); assert(f.state().error);
});
const preloaderCode = ts.transpileModule(await readFile('src/components/ChatPreloader.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function runtime(platform, focused = true) {
  let cleanup, time = 1_000_000, hidden = false;
  const intervals = new Map(), timers = new Map(), documentEvents = new Map(), windowEvents = new Map(), streams = [], calls = [], events = [], appListeners = new Set();
  const app = { currentState: 'active', addEventListener: (_name, listener) => { appListeners.add(listener); return { remove: () => appListeners.delete(listener) }; } };
  class Stream {
    constructor() { this.listeners = new Map(); this.closed = false; streams.push(this); }
    addEventListener(name, listener) { this.listeners.set(name, listener); }
    close() { this.closed = true; }
    emit(value) { this.listeners.get('chat')({ data: typeof value === 'string' ? value : JSON.stringify(value) }); }
  }
  const document = { get hidden() { return hidden; }, addEventListener: (name, fn) => documentEvents.set(name, fn), removeEventListener: name => documentEvents.delete(name) };
  const window = { addEventListener: (name, fn) => windowEvents.set(name, fn), removeEventListener: name => windowEvents.delete(name) };
  const store = { refresh: force => { calls.push(force); return Promise.resolve(); }, ingest: value => events.push(['message', value]), remove: id => events.push(['removed', id]) };
  const module = { exports: {} };
  runInNewContext(preloaderCode, { module, exports: module.exports, document, window, EventSource: Stream, Date: { now: () => time },
    setInterval: (fn, ms) => { intervals.set(fn, ms); return fn; }, clearInterval: fn => intervals.delete(fn),
    setTimeout: (fn, ms) => { timers.set(fn, ms); return fn; }, clearTimeout: fn => timers.delete(fn),
    require: name => name === 'react' ? { useEffect: fn => { cleanup = fn(); } } : name === 'react-native' ? { Platform: { OS: platform }, AppState: app } : name.includes('chatStore') ? { chatStore: store } : name.includes('chatBlockedUsers') ? { loadChatBlockedUsers: () => Promise.resolve([]) } : { API_BASE_URL: '/api' },
  });
  module.exports.useChatTransport(focused);
  return { calls, streams, events, intervals, timers, documentEvents, windowEvents, appListeners,
    poll: (ms = 4000) => { time += ms; [...intervals.keys()].forEach(fn => fn()); },
    appState: state => { app.currentState = state; [...appListeners].forEach(fn => fn(state)); },
    visibility: value => { hidden = value; documentEvents.get('visibilitychange')?.(); }, cleanup: () => cleanup(),
  };
}
for (const platform of ['web', 'ios', 'android']) await check(`${platform}: away from chat no requests, timers or streams`, async () => {
  const r = runtime(platform, false);
  r.poll(60_000); r.appState('active'); r.visibility(false);
  assert.equal(r.calls.length, 0); assert.equal(r.streams.length, 0);
  assert.equal(r.intervals.size, 0); assert.equal(r.appListeners.size, 0);
});
for (const platform of ['ios', 'android']) await check(`${platform}: active chat polls and pauses while the app is backgrounded`, async () => {
  const r = runtime(platform); assert.equal(r.calls.length, 1); assert.equal(r.streams.length, 0);
  r.poll(); assert.equal(r.calls.length, 2); r.appState('background'); r.poll(); assert.equal(r.calls.length, 2);
  r.appState('active'); assert.equal(r.calls.length, 3); assert.equal(r.calls.at(-1), true);
  r.cleanup(); assert.equal(r.intervals.size, 0); assert.equal(r.timers.size, 0); assert.equal(r.appListeners.size, 0);
});
await check('Web: one focused event stream, polling fallback, hidden-tab pause and clean reconnect', async () => {
  const r = runtime('web'), first = r.streams[0]; assert.equal(r.streams.length, 1);
  first.onopen(); const initial = r.calls.length; r.poll(); assert.equal(r.calls.length, initial);
  assert.equal(initial, 1, 'Opening SSE does not duplicate the initial GET');
  r.poll(20_000); assert.equal(r.calls.length, initial);
  r.poll(40_000); assert.equal(r.calls.length, initial + 1);
  first.emit({ type: 'message', message: message(50) }); first.emit({ type: 'removed', id: 50 }); first.emit('broken json');
  assert.equal(r.events.length, 2); assert.equal(r.events[1][1], 50);
  first.onerror(); assert(first.closed); const failed = r.calls.length; r.poll(); assert.equal(r.calls.length, failed + 1);
  r.visibility(true); const hidden = r.calls.length; r.poll(); assert.equal(r.calls.length, hidden);
  r.visibility(false); assert.equal(r.streams.length, 2); assert.equal(r.calls.at(-1), true);
  r.windowEvents.get('online')(); assert.equal(r.streams.length, 2, 'Waking never duplicates a live stream');
  r.cleanup(); assert(r.streams.at(-1).closed); assert.equal(r.intervals.size, 0); assert.equal(r.timers.size, 0); assert.equal(r.documentEvents.size, 0); assert.equal(r.windowEvents.size, 0);
});
await check('Native blocked-user settings preload once and late storage reads cannot undo a new block', async () => {
  const storageRead = deferred(), writes = []; let reads = 0;
  const storage = { getItem: () => { reads++; return storageRead.promise; }, setItem: async (_key, value) => { writes.push(value); }, removeItem: async () => { writes.push(null); } };
  const bundle = await build({ entryPoints: ['src/api/chatBlockedUsers.ts'], bundle: true, platform: 'node', format: 'cjs', write: false, plugins: [{ name: 'blocked-test', setup(api) {
    api.onResolve({ filter: /^@react-native-async-storage\/async-storage$/ }, () => ({ path: 'storage', namespace: 'blocked-test' }));
    api.onLoad({ filter: /.*/, namespace: 'blocked-test' }, () => ({ contents: 'export default globalThis.__storage;' }));
  } }] });
  const module = { exports: {} }; runInNewContext(bundle.outputFiles[0].text, { module, exports: module.exports, __storage: storage });
  const store = module.exports; assert.equal(store.getCachedChatBlockedUsers(), null);
  const first = store.loadChatBlockedUsers(), second = store.loadChatBlockedUsers(); assert.equal(reads, 1);
  await store.saveChatBlockedUsers([9]); storageRead.resolve('[1]'); await Promise.all([first, second]);
  assert.deepEqual(Array.from(store.getCachedChatBlockedUsers()), [9]); assert.equal(writes.at(-1), '[9]');
  await store.loadChatBlockedUsers(); assert.equal(reads, 1);
  await store.saveChatBlockedUsers([]); assert.equal(writes.at(-1), null); assert.deepEqual(Array.from(store.getCachedChatBlockedUsers()), []);
});
console.log(`Chat preload: ${checks.length} scenarios passed`);
