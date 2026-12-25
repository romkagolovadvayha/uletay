import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';
import { require as requireTS } from 'tsx/cjs/api';

const { chatFeed, chatAvatarSprite, chatDateLabel } = requireTS('../src/utils/chatPresentation.ts', import.meta.url);
const rows = [
  { id: 1, userId: 5, reply: { userId: 8 } },
  { id: 2, userId: 8 },
  { id: 3, userId: 9, deleted: true },
  { id: 4, userId: 1, example: true },
];
assert.equal(chatFeed(rows, null).visible.length, 0, 'Wait for blocked users before displaying messages');
const feed = chatFeed(rows, [8]);
assert.deepEqual(feed.visible.map(row => row.id), [1, 4]);
assert.equal(feed.visible[0].reply, null);
assert.equal(rows[0].reply.userId, 8, 'Filtering must not alter the chat store');
assert.equal(feed.latestVisible, 1);
assert.equal(chatFeed(rows, [1, 5, 8]).allHidden, true);
assert.equal(chatAvatarSprite('/chat-preview/avatars-v1.webp#avatar=24').row, 4);
assert.equal(chatAvatarSprite('/chat-preview/avatars-v1.webp#avatar=25'), null);
const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 1);
assert.equal(chatDateLabel(yesterday.toISOString(), undefined, true), 'Вчера');
assert.notEqual(chatDateLabel(yesterday.toISOString(), undefined), 'Вчера');
assert.equal(chatDateLabel(yesterday.toISOString(), yesterday.toISOString()), undefined);

// Mount the actual hook with isolated storage and transport, without a server or user session.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
const node = { addEventListener() {}, removeEventListener() {} };
const root = createRoot({ ...node, nodeType: 1, namespaceURI: 'http://www.w3.org/1999/xhtml', tagName: 'DIV', ownerDocument: node });
const source = ts.transpileModule(readFileSync(new URL('../src/hooks/useChatActions.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

for (const platform of ['web', 'native']) {
  const sent = [], removed = [], calls = [];
  let status = 200, authErrors = 0, actions;
  const mocks = {
    react: React,
    '../api/chatStore': { chatStore: { remove: id => removed.push(id) } },
    '../api/apiFetch': {
      async apiFetch(path, options) {
        calls.push({ path, ...options, body: options.body && JSON.parse(options.body) });
        return { status, message: { id: 33 } };
      },
    },
  };
  const exports = {};
  runInNewContext(source, { exports, setTimeout, clearTimeout, crypto, require: key => mocks[key] });
  function Composer() {
    actions = exports.useChatActions({
      platform, headers: () => ({ Accept: 'application/json' }),
      onAuthError: () => authErrors++,
      read: async response => {
        if (response.status !== 200) throw Object.assign(new Error('rejected'), { status: response.status });
        return response;
      },
    });
    return null;
  }
  await act(async () => root.render(React.createElement(Composer)));
  const post = (text = ' hello ', reply = 9) =>
    actions.postMessage(text, { id: reply }, (message, body, id) => sent.push([message.id, body, id]));
  await act(async () => {
    await post('  ');
    if (platform === 'web') await post('🎤'.repeat(2001));
  });
  assert.equal(calls.length, 0);

  status = 503;
  await act(async () => { await Promise.all([post(), post()]); });
  assert.equal(calls.length, 1, 'Double tap must not post twice');
  assert.equal(actions.sending, false);
  assert.equal(actions.error, 'rejected');
  const initial = calls[0];
  assert.equal(initial.path, '/chat/messages');
  assert.equal(initial.replaySafe, true);
  assert.equal(initial.credentials, platform === 'web' ? 'include' : undefined);
  assert.ok(initial.body.requestId);
  assert.equal(initial.body.id, platform === 'web' ? undefined : initial.body.requestId);
  status = 200;
  await act(async () => post('hello'));
  assert.deepEqual(calls.at(-1).body, initial.body, 'Retry after lost acknowledgement must reuse its key');
  assert.deepEqual(sent, [[33, 'hello', 9]]);
  assert.equal(actions.error, '');
  status = 403;
  await act(async () => post());
  const nextId = calls.at(-1).body.requestId;
  assert.notEqual(nextId, initial.body.requestId, 'Successful send releases the key');
  assert.equal(authErrors, platform === 'web' ? 0 : 1);
  status = 401;
  await act(async () => post('hello', 10));
  assert.notEqual(calls.at(-1).body.requestId, nextId, 'Changing the reply starts a new request');
  assert.equal(authErrors, platform === 'web' ? 1 : 2);
  assert.equal(actions.error, platform === 'web' ? '' : 'rejected');

  await act(async () => { assert.equal(await actions.remove(33), false); });
  assert.deepEqual(removed, []);
  status = 200;
  await act(async () => { assert.equal(await actions.remove(33), true); });
  assert.equal(calls.at(-1).path, '/chat/messages/33');
  assert.deepEqual(removed, [33]);
  await act(async () => actions.report(21));
  assert.equal(calls.at(-1).body.messageId, 21);
  assert.equal(calls.at(-1).replaySafe, platform === 'native' ? true : undefined);
  assert.equal(actions.notice, 'Жалоба отправлена модератору');
}
await act(async () => root.unmount());
console.log('Chat actions passed: feed, read cursor, sprites, dates, web/native retries, session errors, reports and removal.');
