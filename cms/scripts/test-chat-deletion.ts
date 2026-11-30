import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import mysql, { type ResultSetHeader } from 'mysql2/promise';
import { schemaForDatabase } from './database-schema';

async function main() {
  const port = Number(process.env.TEST_DB_PORT);
  assert(Number.isInteger(port) && port > 1024 && port <= 65535 && port !== 3306, 'Set TEST_DB_PORT to an isolated local database instance.');
  const name = `uletay_chat_delete_${randomUUID().replaceAll('-', '')}`;
  assert(/^uletay_chat_delete_[0-9a-f]{32}$/.test(name));
  const user = process.env.TEST_DB_USER || 'root', password = process.env.TEST_DB_PASS || '';
  process.env.DB_HOST = '127.0.0.1'; process.env.DB_PORT = String(port); process.env.DB_NAME = name;
  process.env.DB_USER = user; process.env.DB_PASS = password;
  process.env.SESSION_SECRET = 'isolated-chat-deletion-test-secret-at-least-32-characters';
  const db = await mysql.createConnection({ host: '127.0.0.1', port, user, password, multipleStatements: true });
  let pool: ReturnType<typeof import('../src/lib/db').getPool> | undefined;
  try {
    await db.query(await schemaForDatabase(name));
    const { getPool } = await import('../src/lib/db'); pool = getPool();
    const { listChatMessages, sendChatMessage } = await import('../src/lib/chat');
    const { DELETE } = await import('../src/app/api/chat/messages/[id]/route');
    const [author] = await db.execute<ResultSetHeader>("INSERT INTO chat_users(vk_id,display_name) VALUES('900000001','Автор проверки')");
    const token = randomBytes(32).toString('hex');
    await db.execute('INSERT INTO chat_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 1 HOUR))', [createHash('sha256').update(token).digest('hex'), author.insertId]);
    const live: number[] = [];
    let deletedId = 0;
    for (let index = 0; index < 70; index++) {
      if (index < 60) {
        const [row] = await db.execute<ResultSetHeader>('INSERT INTO chat_messages(user_id,body,request_id) VALUES(?,?,?)', [author.insertId, `Сохранённое сообщение ${index}`, `live-${index}`]); live.push(row.insertId);
      }
      const [row] = await db.execute<ResultSetHeader>("INSERT INTO chat_messages(user_id,body,request_id,deleted_at) VALUES(?,'',?,DATE_SUB(NOW(),INTERVAL 1 DAY))", [author.insertId, `deleted-${index}`]); deletedId = row.insertId;
    }
    const first = await listChatMessages(null, null);
    assert.equal(first.messages.length, 50); assert.equal(first.hasMore, true); assert.ok(first.messages.every(row => !row.deleted));
    const second = await listChatMessages(first.messages[0].id, null);
    assert.equal(second.messages.length, 10); assert.equal(second.hasMore, false);
    assert.deepEqual([...second.messages, ...first.messages].map(row => row.id), live, 'Cold load and older pagination omit all historic deletions.');
    const tail = await listChatMessages(null, live[0]); assert.equal(tail.messages.length, 50); assert.equal(tail.hasMore, true);
    const tailEnd = await listChatMessages(null, tail.messages.at(-1)!.id); assert.equal(tailEnd.messages.length, 9); assert.equal(tailEnd.hasMore, false);
    const post = (text: string, requestId: string, replyTo?: number) => sendChatMessage(new Request('http://localhost/api/chat/messages', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, requestId, replyTo }) }));
    const original = await post('Сообщение для удаления', 'original-request');
    const reply = await post('Ответ сохраняется', 'reply-request-id', original.id);
    const response = await DELETE(new Request(`http://localhost/api/chat/messages/${original.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }), { params: Promise.resolve({ id: String(original.id) }) });
    assert.equal(response.status, 200);
    const after = await listChatMessages(null, original.id - 1);
    assert.deepEqual(after.messages.map(row => row.id), [reply.id]); assert.equal(after.messages[0].reply, null);
    assert.ok(after.removed.includes(original.id), 'The removed-ID feed remains compatible with released clients.');
    const duplicate = await post('Сообщение для удаления', 'original-request');
    assert.equal(duplicate.id, original.id); assert.equal(duplicate.deleted, true); assert.equal(duplicate.text, '', 'A retried send cannot recreate a deleted message.');
    const [archivedReply] = await db.execute<ResultSetHeader>('INSERT INTO chat_messages(user_id,body,request_id,reply_to) VALUES(?,?,?,?)', [author.insertId, 'Ответ на старое удаление', 'archived-reply', deletedId]);
    const archived = await listChatMessages(null, archivedReply.insertId - 1); assert.equal(archived.messages[0].reply, null);
    console.log('PASS: isolated SQL and actual DELETE handler; 70 historic deletions hidden, live-only cursor pagination, removed-ID compatibility, replies without deleted quotes and duplicate-send protection.');
  } finally {
    await pool?.end();
    await db.query(`DROP DATABASE IF EXISTS ${mysql.escapeId(name)}`);
    await db.end();
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
