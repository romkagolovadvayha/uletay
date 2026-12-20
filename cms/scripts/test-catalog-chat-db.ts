import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { NextRequest } from 'next/server';
import { schemaForDatabase } from './database-schema';

// Only an explicit, disposable, local QA instance. Do not load the application .env.
async function main() {
  const port = Number(process.env.TEST_DB_PORT);
  assert(Number.isInteger(port) && port > 1024 && port <= 65535 && port !== 3306);
  const database = 'uletay_api_test_' + randomUUID().replaceAll('-', '');
  const host = '127.0.0.1', user = process.env.TEST_DB_USER || 'root', password = process.env.TEST_DB_PASS || '';
  Object.assign(process.env, { DB_HOST: host, DB_PORT: String(port), DB_NAME: database, DB_USER: user, DB_PASS: password });
  const db = await mysql.createConnection({ host, port, user, password, multipleStatements: true });
  const [instance] = await db.query<RowDataPacket[]>('SELECT @@port AS port');
  assert.equal(instance[0].port, port);
  const quoted = mysql.escapeId(database);
  await db.query('CREATE DATABASE ' + quoted + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  const { getPool } = await import('../src/lib/db');
  try {
    await db.query(await schemaForDatabase(database));
    const [connected] = await getPool().query<RowDataPacket[]>('SELECT DATABASE() AS db, @@port AS port');
    assert.equal(connected[0].db, database);
    assert.equal(connected[0].port, port);
    const source = await readFile(new URL('../seed/content.json', import.meta.url), 'utf8');
    await db.execute('INSERT INTO app_content (id,content) VALUES(1,?)', [source]);
    const catalog = await import('../src/lib/app-data');
    const { GET } = await import('../src/app/api/data/route');
    const health = await import('../src/app/api/health/route');
    const get = (tag:string) => GET(new NextRequest('https://test.invalid/api/data', { headers: { 'If-None-Match': tag } }));
    const hash = createHash('sha256').update(source).digest('hex');
    const first = await get('"' + hash + '"');
    assert.equal(first.status, 200);
    const etag = first.headers.get('etag')!;
    const payload = await first.json();
    assert.equal('"' + payload.revision + '"', etag);
    assert(catalog.validateAppData(payload));
    assert.equal((await get('W/' + etag)).status, 304);
    assert.equal((await health.GET()).status, 200);
    const raw = await catalog.getAppData();
    assert.equal(raw.revision, hash);
    assert.ok(Date.parse((await catalog.getClientAppSnapshot()).updatedAt));
    const fresh = JSON.parse(source);
    fresh.festival.name = 'QA external update';
    await db.execute('UPDATE app_content SET content=?, updated_at=updated_at WHERE id=1', [JSON.stringify(fresh)]);
    await assert.rejects(catalog.saveAppData(raw), catalog.AppDataConflictError);
    await assert.rejects(catalog.saveClientAppData(payload), catalog.AppDataConflictError);
    const changed = await get(etag);
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).festival.name, fresh.festival.name);
    assert.notEqual(changed.headers.get('etag'), etag);
    await db.query("INSERT INTO chat_users(vk_id,display_name,is_active) VALUES('preview-chat-01','Example',FALSE),('123','Visitor',TRUE),('456','Another',TRUE)");
    await db.query(`INSERT INTO chat_messages(user_id,body,reply_to,request_id,deleted_at) VALUES
      (1,'Sample',NULL,'preview-chat-v1-001',NULL),
      (2,'Reply to sample',1,'real-reply-request',NULL),
      (2,'Similar ID',NULL,'preview-chat-v1-001',NULL),
      (2,'Removed',NULL,'removed-message-01',NOW()),
      (3,'Ordinary reply',2,'other-reply-request',NULL)`);
    const chat = await import('../src/lib/chat');
    const page = await chat.listChatMessages(null, null);
    assert.deepEqual(page.messages.map(m => m.id), [2, 3, 5]);
    assert.deepEqual([...page.removed].sort(), [1, 4]);
    assert.equal(page.messages[0].reply, null);
    assert.equal(page.messages[2].reply?.id, 2);
    assert(page.messages.every(m => !m.example));
    assert.deepEqual((await chat.listChatMessages(3, null)).messages.map(m => m.id), [2]);
    assert.deepEqual((await chat.listChatMessages(null, 2)).messages.map(m => m.id), [3, 5]);
    const token = await chat.issueChatBearer(2);
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    const request = (replyTo:number) => new Request('https://test.invalid/api/chat/messages', {
      method:'POST', headers, body:JSON.stringify({ text:'Genuine', replyTo, requestId:'new-real-message-01' }),
    });
    assert.equal(await chat.browserChatBearer(2, request(3)), token);
    assert.notEqual(await chat.browserChatBearer(3, request(3)), token);
    await assert.rejects(chat.sendChatMessage(request(1)), (error:unknown) => error instanceof chat.ChatError && error.status === 409);
    const message = await chat.sendChatMessage(request(3));
    assert.equal(message.reply?.id, 3);
    assert.equal((await chat.sendChatMessage(request(3))).id, message.id);
    const wishes = await import('../src/lib/artist-wishes');
    const food = await import('../src/lib/food-reviews');
    const write = (body: unknown) => new Request('https://test.invalid/api/fixture', {
      method:'POST', headers, body:JSON.stringify(body),
    });
    const ballot = await wishes.getArtistWishes();
    const artistId = ballot.artists[0].id;
    assert.equal(ballot.year, raw.festival.year);
    const vote = { artistId, voted: true, year: ballot.year };
    assert.equal((await wishes.saveArtistWishVote(write(vote))).votes, 1);
    assert.equal((await wishes.saveArtistWishVote(write(vote))).votes, 1, 'retry does not duplicate votes');
    assert.equal((await wishes.getArtistWishes()).artists.find(row => row.id === artistId)?.votes, 1);
    assert.equal((await wishes.saveArtistWishVote(write({ ...vote, voted: false }))).votes, 0);
    const ratings = await food.getFoodRatings();
    assert.deepEqual(ratings.ratings.map(r => r.vendorId), raw.foodcourt.map(v => v.id));
    const review = { vendorId: ratings.ratings[0].vendorId, year: ratings.year, stars: 4, text: 'QA review' };
    assert.equal((await food.saveFoodReview(write(review))).rating.average, 4);
    assert.equal((await food.saveFoodReview(write({ ...review, stars: 3 }))).rating.count, 1);
    assert.equal((await food.getFoodRatings()).ratings[0].average, 3);
    const [kept] = await db.query<RowDataPacket[]>('SELECT body,deleted_at FROM chat_messages WHERE id=1');
    assert.equal(kept[0].body, 'Sample');
    assert.equal(kept[0].deleted_at, null);
    const {chatEventStream, publishChatEvent} = await import('../src/lib/chat-events');
    const active = new AbortController(), stalled = new AbortController();
    const live = chatEventStream(active.signal).getReader(), slow = chatEventStream(stalled.signal).getReader();
    try {
      await live.read();
      for (let i = 0; i < 100; i++) {
        publishChatEvent({ type:'message', message:{ id:i, text:'x'.repeat(2000) } });
        assert.equal((await live.read()).done, false);
      }
      let n = 0;
      while (!(await slow.read()).done) n++;
      assert(n > 1 && n < 50);
      active.abort();
      assert((await live.read()).done);
    } finally { active.abort(); stalled.abort(); }
    console.log('PASS: migrated DB, conditional GET, conflict protection, legacy reads, chat visibility, reply privacy, idempotent sends, votes, reviews, session reuse and bounded SSE.');
  } finally {
    await getPool().end();
    await db.query('DROP DATABASE ' + quoted);
    await db.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
