import './load-env';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { sealData } from 'iron-session';
import { schemaForDatabase } from './database-schema';
import { foodReviewYear } from '../../shared/food-reviews';

async function main() {
  const origin = process.env.FOOD_REVIEW_TEST_ORIGIN || 'http://127.0.0.1:3017';
  if (process.env.DB_NAME !== 'uletay_food_reviews_test' || process.env.DB_PORT !== '3349' || !['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw Error('Food review tests require the isolated local database on port 3349');
  const db = await mysql.createConnection({ host: '127.0.0.1', port: 3349, user: 'root', multipleStatements: true });
  await db.query(await schemaForDatabase('uletay_food_reviews_test'));
  const content = JSON.parse(await readFile('seed/content.json', 'utf8'));
  content.foodcourt = JSON.parse(await readFile('seed/foodcourt.json', 'utf8'));
  await db.execute('INSERT INTO app_content(id,content) VALUES(1,?) ON DUPLICATE KEY UPDATE content=VALUES(content)', [JSON.stringify(content)]);
  const year = foodReviewYear(), vendorId = content.foodcourt[0].id, otherVendor = content.foodcourt[1].id, users: number[] = [];
  async function user() {
    const [row] = await db.execute<ResultSetHeader>('INSERT INTO chat_users(vk_id,display_name) VALUES(?,?)', [`8${Date.now()}${users.length}`, 'Проверка отзывов']);
    users.push(row.insertId); const bearer = randomBytes(32).toString('hex');
    await db.execute('INSERT INTO chat_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 1 HOUR))', [createHash('sha256').update(bearer).digest('hex'), row.insertId]);
    return { id: row.insertId, bearer };
  }
  async function request(path: string, method = 'GET', body?: unknown, bearer?: string) {
    return fetch(`${origin}/api/foodcourt${path}`, { method, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  }
  const input = (stars = 5, text = 'Вкусно и быстро') => ({ vendorId, stars, text, year });
  try {
    const first = await user(), second = await user();
    assert.ok([401, 403].includes((await request('/reviews', 'POST', input())).status));
    for (const body of [input(0), input(6), input(2.5), input(5, ' \n '), input(5, 'а'.repeat(2001))]) assert.equal((await request('/reviews', 'POST', body, first.bearer)).status, 400);
    assert.equal((await request('/reviews', 'POST', { ...input(), vendorId: 'missing' }, first.bearer)).status, 404);
    assert.equal((await request('/reviews', 'POST', { ...input(), year: year - 1 }, first.bearer)).status, 409);
    await db.execute('INSERT INTO foodcourt_reviews(vendor_id,review_year,user_id,stars,body) VALUES(?,?,?,?,?)', [vendorId, year - 1, first.id, 1, 'Прошлогодний отзыв']);
    let response = await request('/reviews', 'POST', input(), first.bearer); assert.equal(response.status, 200); const saved = await response.json();
    assert.equal(saved.rating.average, 5); assert.equal(saved.rating.count, 1); assert.equal(saved.rating.totalReviews, 2);
    response = await request('/reviews', 'POST', input(3, 'Нормально'), second.bearer); assert.equal(response.status, 200);
    assert.equal((await response.json()).rating.average, 4);
    response = await request('/reviews', 'POST', input(1, 'Изменил впечатление'), first.bearer); assert.equal(response.status, 200); const edited = await response.json();
    assert.equal(edited.review.id, saved.review.id); assert.equal(edited.rating.average, 2); assert.equal(edited.rating.count, 2); assert.equal(edited.rating.totalReviews, 3);
    const concurrent = await Promise.all([request('/reviews', 'POST', input(1), first.bearer), request('/reviews', 'POST', input(1), first.bearer)]);
    assert.ok(concurrent.every(item => item.status === 200));
    response = await request(`/reviews/mine?vendorId=${vendorId}`, 'GET', undefined, first.bearer); assert.equal((await response.json()).review.stars, 1);
    response = await request(`/reviews?vendorId=${vendorId}`); let page = await response.json(); assert.equal(page.reviews.length, 3); assert.ok(page.reviews.some((item: { year: number }) => item.year === year - 1));
    response = await request(`/reviews?vendorId=${otherVendor}`); assert.deepEqual((await response.json()).reviews, []);
    response = await request('/ratings'); assert.equal(response.headers.get('cache-control'), 'no-store'); const feed = await response.json(); assert.equal(feed.year, year); assert.equal(feed.ratings.find((item: { vendorId: string }) => item.vendorId === otherVendor).average, null);
    const csrf = randomBytes(24).toString('base64url'), cookie = `uletay_visitor=${await sealData({ userId: first.id, csrf }, { password: process.env.SESSION_SECRET!, ttl: 3600 })}`;
    response = await fetch(`${origin}/api/foodcourt/reviews`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Chat-CSRF': csrf }, body: JSON.stringify(input(1)) }); assert.equal(response.status, 200, 'Cookie and CSRF auth also work');
    response = await fetch(`${origin}/api/foodcourt/reviews`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Chat-CSRF': 'wrong' }, body: JSON.stringify(input()) }); assert.equal(response.status, 403);
    for (let index = 0; index < 35; index++) await db.execute('INSERT INTO foodcourt_reviews(vendor_id,review_year,user_id,stars,body) VALUES(?,?,?,?,?)', [vendorId, year - 2 - index, first.id, 5, `Архивный отзыв ${index}`]);
    response = await request(`/reviews?vendorId=${vendorId}`); page = await response.json(); assert.equal(page.reviews.length, 30); assert.equal(page.hasMore, true);
    response = await request(`/reviews?vendorId=${vendorId}&before=${page.nextBefore}`); const older = await response.json(); assert.equal(older.reviews.length, 8); assert.equal(older.hasMore, false); assert.ok(!older.reviews.some((item: { id: number }) => page.reviews.some((recent: { id: number }) => recent.id === item.id)));
    for (let index = 0; index < 2; index++) assert.equal((await request('/reviews/report', 'POST', { reviewId: saved.review.id }, second.bearer)).status, 200);
    const [reports] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM foodcourt_review_reports WHERE review_id=?', [saved.review.id]); assert.equal(reports[0].count, 1);
    assert.equal((await request(`/reviews/${saved.review.id}`, 'DELETE', undefined, second.bearer)).status, 404, 'Another user cannot delete a review');
    await db.execute("UPDATE foodcourt_reviews SET body='',deleted_at=NOW(),moderated_at=NOW() WHERE id=?", [saved.review.id]);
    assert.equal((await request('/reviews', 'POST', input(), first.bearer)).status, 403, 'A moderated review cannot be restored by an upsert');
    response = await request('/ratings'); assert.equal((await response.json()).ratings.find((item: { vendorId: string }) => item.vendorId === vendorId).average, 3);
    const [secondReviews] = await db.query<RowDataPacket[]>('SELECT id FROM foodcourt_reviews WHERE user_id=? AND review_year=?', [second.id, year]);
    response = await request(`/reviews/${secondReviews[0].id}`, 'DELETE', undefined, second.bearer); assert.equal(response.status, 200); assert.equal((await response.json()).rating.count, 0);
    await db.execute('DELETE FROM chat_sessions WHERE user_id=?', [first.id]);
    await db.execute('DELETE FROM chat_users WHERE id=?', [first.id]);
    const [remaining] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM foodcourt_reviews WHERE user_id=?', [first.id]); assert.equal(remaining[0].count, 0, 'Account removal cascades to reviews');
    console.log('PASS: real HTTP + isolated SQL: auth, CSRF, validation, mandatory review, yearly average, editing, concurrent retry, vendor isolation, archive pagination, reporting, moderation, ownership, deletion and account cascade.');
  } finally {
    if (users.length) { await db.query('DELETE FROM chat_sessions WHERE user_id IN (?)', [users]); await db.query('DELETE FROM chat_users WHERE id IN (?)', [users]); }
    await db.end();
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
