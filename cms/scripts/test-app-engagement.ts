// Run by test-backward-migration.ts on a fresh, isolated legacy-schema fixture.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppFeedback } from '../src/app/admin/components/AppFeedback';
import { AppUpdates } from '../src/app/admin/components/AppUpdates';
import { GET } from '../src/app/api/app-updates/route';
import * as feedback from '../src/app/api/app-feedback/route';
import { getUpdatePolicy, saveUpdatePolicy } from '../src/lib/app-updates';
import { listAppFeedback, markAppFeedback, saveAppFeedback } from '../src/lib/app-feedback';
import { config } from '../src/lib/config';
import { getPool } from '../src/lib/db';

async function verify() {
  assert.equal(config.dbHost, '127.0.0.1');
  assert(config.dbPort > 1024 && config.dbPort !== 3306 && config.dbPort === Number(process.env.TEST_DB_PORT));
  assert.match(config.dbName, /^uletay_migration_test_[0-9a-f]{32}$/);
  const check = (query: string) => GET(new Request('http://localhost/api/app-updates?' + query));
  const disabled = { latestVersion: null, latestBuild: null, minimumVersion: null, message: '' };
  for (const query of ['', 'store=unknown', 'store=play&store=ios']) {
    assert.equal((await check(query)).status, 400);
  }
  for (const store of ['play', 'rustore', 'ios']) {
    const response = await check('store=' + store);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), disabled);
  }
  const previous = await getUpdatePolicy('ios');
  const policy = { latestVersion: '1.2.10', latestBuild: 23, minimumVersion: '1.2.1', message: 'Исправления 🎶' };
  assert(await saveUpdatePolicy({ ...previous, policy }));
  assert.equal(await saveUpdatePolicy(previous), false, 'Concurrent initial edit rejected');
  assert.deepEqual(await (await check('store=ios')).json(), policy);
  assert.deepEqual(await (await check('store=play')).json(), disabled);
  const editor = renderToStaticMarkup(await AppUpdates({ store: 'ios' }));
  assert.match(editor, /Отключить напоминание и блокировку/);
  assert.match(editor, /<input(?=[^>]*name="latestBuild")(?=[^>]*value="23")/);
  assert.match(editor, /name="confirmMinimum"/);
  assert.match(editor, /Исправления 🎶/);
  const active = await getUpdatePolicy('ios');
  assert(await saveUpdatePolicy({ ...active, policy: disabled }));
  assert.equal(await saveUpdatePolicy(active), false, 'Stale edits cannot reinstate a revoked update');
  assert.deepEqual(await (await check('store=ios')).json(), disabled);
  const legacyPolicy = { latestVersion: '1.1.1', minimumVersion: null, message: '' };
  assert(await saveUpdatePolicy({ store: 'play', revision: 0, policy: legacyPolicy }));
  assert.deepEqual(await (await check('store=play')).json(), { ...legacyPolicy, latestBuild: null });
  assert(await saveUpdatePolicy({ store: 'rustore', revision: 0, policy }));
  assert.deepEqual(await (await check('store=rustore')).json(), policy);

  assert(!('GET' in feedback), 'No public feedback feed');
  const post = (data: unknown, type = 'application/json') => feedback.POST(new Request(
    'http://localhost/api/app-feedback',
    { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(data) },
  ));
  const input = { store: 'rustore' as const, version: '1.2.3', rating: 4,
    requestId: randomUUID(), comment: '  Удобно! 🎸\r\nЖдём новое расписание  ' };
  assert.equal((await post(input, 'text/plain')).status, 415);
  assert.equal((await post({ ...input, comment: 'x'.repeat(17000) })).status, 413);
  for (const bad of [{ rating: 0 }, { comment: '   ' }, { comment: 'x'.repeat(1001) },
    { store: 'other' }, { requestId: '123' }, { version: '1.0' }]) {
    assert.equal((await post({ ...input, ...bad })).status, 400);
  }
  assert.deepEqual(await (await post(input)).json(), { ok: true });
  const queue = await listAppFeedback({ store: 'rustore', status: 'new', rating: '4' });
  assert.equal(queue.total, 1);
  const row = queue.rows[0];
  assert.equal(row.comment, 'Удобно! 🎸\nЖдём новое расписание');
  assert.equal(row.version, input.version);
  assert.equal(row.handled, 0);
  assert(row.created > 0 && !('request_id' in row));
  const inbox = renderToStaticMarkup(await AppFeedback({ params: { store: 'rustore', status: 'new' } }));
  assert.match(inbox, /Удобно! 🎸/);
  assert.match(inbox, /Отметить обработанным/);
  assert(!inbox.includes(input.requestId));
  assert(await markAppFeedback(row.id, true));
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(await (await post({ ...input, comment: 'Повтор' })).json(), { ok: true });
  }
  const limited = await post(input);
  assert.equal(limited.status, 429);
  assert(Number(limited.headers.get('Retry-After')) > 0);
  assert.equal((await listAppFeedback({ status: 'new' })).total, 0);
  const handled = await listAppFeedback({ status: 'handled' });
  assert.equal(handled.total, 1);
  assert.equal(handled.rows[0].comment, row.comment);
  assert(await markAppFeedback(row.id, false));
  assert.equal((await listAppFeedback({})).unread, 1);
  for (let n = 0; n < 25; n++) {
    await saveAppFeedback({ ...input, store: 'ios', requestId: randomUUID(), rating: 5 });
  }
  assert.equal((await listAppFeedback({ store: 'ios', rating: '5' })).total, 25);
  const final = await listAppFeedback({ page: '999' });
  assert.equal(final.pages, 2);
  assert.equal(final.page, 2);
  assert.equal(final.rows.length, 1);
  assert.equal(final.rows[0].id, row.id);
  assert(await markAppFeedback(row.id, true));
  console.log('PASS: independent store policies, rollback, stale edits, private feedback, filters, pagination, duplicate retries, rate limits.');
}

void verify().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => getPool().end());
