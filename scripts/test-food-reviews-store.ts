import assert from 'node:assert/strict';
import { createFoodReviewsStore } from '../src/api/foodReviewsStore';
import { foodReviewYear, formatFoodRating, readFoodReviewInput, type FoodReview, type FoodRating } from '../shared/food-reviews';

const now = Date.parse('2026-11-30T12:00:00Z'), year = 2026;
const review: FoodReview = { id: 1, vendorId: 'forrest', userId: 1, name: 'Участник', avatar: null, stars: 4, text: 'Вкусно', year, createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString() };
const rating: FoodRating = { vendorId: 'forrest', year, average: 4, count: 1, totalReviews: 2 };
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const account = { user: { id: 1, name: 'Участник' }, csrf: 'test', bearer: 'a'.repeat(64) };
let calls: { path: string; init: RequestInit }[] = [], fail = false, hold: (() => void) | null = null;
const store = createFoodReviewsStore({ now: () => now, request: async (path, init) => {
  calls.push({ path, init });
  if (path.endsWith('/ratings')) return json({ year, ratings: [rating] });
  if (path.includes('/mine')) return json({ review: null, year });
  if (init.method === 'POST') {
    if (hold) await new Promise<void>(resolve => { hold = resolve; });
    if (fail) return json({ error: 'Нет сети' }, 503);
    return json({ review, rating });
  }
  return json({ vendorId: 'forrest', reviews: [review], hasMore: false, nextBefore: null });
} });

async function main() {
  assert.equal(foodReviewYear(new Date('2026-12-31T19:59:59Z')), 2026);
  assert.equal(foodReviewYear(new Date('2026-12-31T20:00:00Z')), 2027);
  assert.equal(formatFoodRating(4.05), '4.1'); assert.equal(formatFoodRating(null), '—');
  for (const stars of [0, 6, 3.2, '5']) assert.throws(() => readFoodReviewInput({ vendorId: 'x', stars, text: 'Хорошо', year }));
  assert.throws(() => readFoodReviewInput({ vendorId: 'x', stars: 5, text: ' \n ', year }));
  assert.throws(() => readFoodReviewInput({ vendorId: 'x', stars: 5, text: 'а'.repeat(2001), year }));
  assert.equal(readFoodReviewInput({ vendorId: 'x', stars: 5, text: ' Хорошо\r\n ', year }).text, 'Хорошо');
  await Promise.all([store.refreshRatings(), store.refreshRatings(), store.refreshRatings()]);
  assert.equal(calls.filter(call => call.path.endsWith('/ratings')).length, 1, 'Summary requests are deduplicated');
  await assert.rejects(store.save('forrest', 5, 'Хорошо'), /Войдите/);
  store.setSession(account);
  await store.refreshMine('forrest');
  fail = true;
  await assert.rejects(store.save('forrest', 5, 'Хорошо'), /Нет сети/);
  assert.equal(store.getSnapshot().vendors.forrest.saving, false);
  assert.equal(store.getSnapshot().feed?.ratings[0].count, 1, 'Failed review cannot add a rating');
  fail = false;
  await store.save('forrest', 4, 'Вкусно');
  assert.equal(store.getSnapshot().vendors.forrest.mine?.stars, 4);
  assert.equal(store.getSnapshot().vendors.forrest.reviews?.length, 1);
  await store.save('forrest', 4, 'Вкусно');
  assert.equal(store.getSnapshot().vendors.forrest.reviews?.length, 1, 'Retry does not duplicate the review');
  assert.equal(new Headers(calls.find(call => call.init.method === 'POST')!.init.headers).get('Authorization'), `Bearer ${account.bearer}`);
  hold = () => {};
  const pending = store.save('forrest', 4, 'Вкусно');
  await Promise.resolve();
  await assert.rejects(store.save('forrest', 4, 'Вкусно'), /уже отправляется/);
  store.setSession({ ...account, user: { id: 2 } });
  hold!();
  await assert.rejects(pending, /Профиль изменился/);
  assert.equal(store.getSnapshot().vendors.forrest.mine, null, 'Personal rating is cleared when switching users');
  assert.equal(store.getSnapshot().vendors.forrest.saving, false);
  store.setSession(null);
  assert.equal(store.getSnapshot().session, null);
  console.log('PASS: food review validation, year rollover, request deduplication, mandatory text, failed saves, retry, duplicate submit and account isolation.');
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
