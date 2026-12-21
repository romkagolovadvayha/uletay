import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import mysql, { type RowDataPacket } from 'mysql2/promise';

async function main() {
  const port = Number(process.env.TEST_DB_PORT);
  assert(Number.isInteger(port) && port > 1024 && port <= 65535 && port !== 3306,
    'Set TEST_DB_PORT to an isolated local database instance, never the default production port.');
  const name = `uletay_migration_test_${randomUUID().replaceAll('-', '')}`;
  assert(/^uletay_migration_test_[0-9a-f]{32}$/.test(name));
  const cms = path.resolve(__dirname, '..');
  const original = await readFile(path.join(cms, '../tests/compat/schema-1.0.21.sql.txt'), 'utf8');
  assert.equal(createHash('sha256').update(original.replaceAll('\r\n', '\n')).digest('hex'),
    '089c52603dd6585335ea23b325123f420ce9eac48bb1aa5b5f69d7afdf36434a',
    'The released schema fixture must remain unchanged.');
  const user = process.env.TEST_DB_USER || 'root', password = process.env.TEST_DB_PASS || '';
  const db = await mysql.createConnection({ host: '127.0.0.1', port, user, password, multipleStatements: true });
  const quotedName = mysql.escapeId(name);
  try {
    await db.query(original.replace('CREATE DATABASE IF NOT EXISTS uletay', `CREATE DATABASE IF NOT EXISTS ${quotedName}`)
      .replace('USE uletay;', `USE ${quotedName};`));
    const content = await readFile(path.join(cms, 'seed/content.json'), 'utf8');
    await db.execute('INSERT INTO app_content(id,content) VALUES(1,?)', [content]);
    await db.query("INSERT INTO push_subscriptions(platform,expo_token,active) VALUES('android','ExponentPushToken[legacy-qa]',1),('ios','ExpoPushToken[legacy-ios-qa]',0)");
    await db.query("INSERT INTO push_subscriptions(platform,endpoint,endpoint_hash,p256dh,auth_secret) VALUES('web','https://push.invalid/legacy',REPEAT('a',64),'existing-key','existing-auth')");
    await db.query("INSERT INTO push_rustore_subscriptions(push_token,token_hash) VALUES('legacy-rustore-token',REPEAT('b',64))");
    await db.query("INSERT INTO push_subscription_favorites(subscription_id,favorite_key) VALUES(1,'headliner:existing-artist')");
    await db.query("INSERT INTO chat_users(vk_id,display_name) VALUES('90000000001','Существующий участник')");
    await db.query("INSERT INTO chat_messages(user_id,body,request_id) VALUES(1,'Сохранённое сообщение','legacy-request')");
    await db.query("INSERT INTO chat_sessions(token_hash,user_id,expires_at) VALUES(REPEAT('c',64),1,DATE_ADD(NOW(),INTERVAL 1 DAY))");
    const [tables] = await db.query<RowDataPacket[]>('SHOW TABLES');
    async function snapshot(includeEngagement = false) {
      const result: Record<string, string> = {};
      const currentTables = includeEngagement
        ? [...tables, { name: 'app_feedback' }, { name: 'app_update_policies' }]
        : tables;
      for (const row of currentTables) {
        const table = String(Object.values(row)[0]);
        // Compare all legacy fields. The only additional field is derived from the catalog bytes.
        const fields = table === 'app_content' ? 'id,content,updated_at' : '*';
        const [rows] = await db.query<RowDataPacket[]>(`SELECT ${fields} FROM ${mysql.escapeId(table)}`);
        result[table] = JSON.stringify(rows.map(item => JSON.stringify(item)).sort());
      }
      return result;
    }
    const before = await snapshot();
    const require = createRequire(import.meta.url);
    const env = { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: String(port), DB_NAME: name, DB_USER: user, DB_PASS: password,
      UPLOAD_DIR: path.join(cms, '../tmp/release-readiness/migration-uploads') };
    function migrate() {
      const migration = spawnSync(process.execPath, [require.resolve('tsx/cli'), 'scripts/migrate.ts'], {
        cwd: cms, encoding: 'utf8', windowsHide: true, env,
      });
      assert.equal(migration.status, 0, migration.error?.message || migration.stderr);
    }
    for (let index = 0; index < 2; index++) {
      migrate();
      assert.deepEqual(await snapshot(), before, 'Migration changed existing rows, tokens, favorites or messages.');
      const [versions] = await db.query<RowDataPacket[]>('SELECT content_revision FROM app_content WHERE id=1');
      assert.equal(versions[0].content_revision, createHash('sha256').update(content).digest('hex'));
    }
    await db.beginTransaction();
    try {
      const alternate = content + ' ';
      await db.execute('UPDATE app_content SET content=? WHERE id=1', [alternate]);
      const [versions] = await db.query<RowDataPacket[]>('SELECT content_revision FROM app_content WHERE id=1');
      assert.equal(versions[0].content_revision, createHash('sha256').update(alternate).digest('hex'),
        'Old writers must invalidate the cache even when updated_at has not changed');
    } finally {
      await db.rollback();
    }
    assert.deepEqual(await snapshot(), before);
    for (const table of ['chat_push_subscriptions', 'chat_reply_notifications', 'foodcourt_reviews', 'foodcourt_review_reports', 'app_feedback', 'app_update_policies']) {
      const [rows] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS count FROM ${mysql.escapeId(table)}`);
      assert.equal(rows[0].count, 0, `${table} must be added without fabricated data`);
    }
    const engagement = spawnSync(process.execPath, [require.resolve('tsx/cli'), 'scripts/test-app-engagement.ts'], {
      cwd: cms, encoding: 'utf8', windowsHide: true, env,
    });
    assert.equal(engagement.status, 0, engagement.error?.message || engagement.stderr);
    assert.deepEqual(await snapshot(), before, 'App updates and private feedback must not modify legacy tables.');
    const withFeedback = await snapshot(true);
    migrate();
    assert.deepEqual(await snapshot(true), withFeedback, 'Repeated deployment must preserve versions, build, comments and status.');
    console.log(engagement.stdout.trim());
    console.log(`PASS: three migrations from frozen 1.0.21 schema; ${tables.length} legacy tables unchanged, catalog bytes, tokens, favorites, messages, login, policies and feedback preserved.`);
  } finally {
    // Only the unique database created above on the explicit local QA port.
    await db.query(`DROP DATABASE IF EXISTS ${quotedName}`);
    await db.end();
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
