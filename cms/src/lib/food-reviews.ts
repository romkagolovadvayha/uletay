import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { foodReviewYear, foodVendorId, readFoodReviewInput, type FoodRating, type FoodRatingsFeed, type FoodReview, type FoodReviewsPage } from '../../../shared/food-reviews';
import { getPool } from './db';
import { getClientDirectory } from './app-data';
import { ChatError, requireChatUser } from './chat';
import { chatDisplayName, chatId } from './chat-input';
import { jsonResponse } from './api-response';
import { readRequestJson, RequestJsonError } from './request-json';
import { consumeRateLimit, RateLimitError, requestSource } from './rate-limit';

export class FoodReviewError extends Error { constructor(message: string, public status = 400) { super(message); } }
export function foodResponse(value: unknown, status = 200) {
  const response = jsonResponse(value, status);
  response.headers.set('Cache-Control', 'no-store'); response.headers.set('Vary', 'Cookie, Authorization');
  return response;
}
export function foodFailure(error: unknown) {
  if (error instanceof RateLimitError) { const response = foodResponse({ error: error.message }, 429); response.headers.set('Retry-After', String(error.retryAfter)); return response; }
  if (error instanceof FoodReviewError || error instanceof ChatError) return foodResponse({ error: error.message }, error.status);
  if (error instanceof RequestJsonError) return foodResponse({ error: 'Неверный формат или размер отзыва' }, error.status);
  console.error('[food-reviews] Request failed:', error instanceof Error ? error.name : 'UnknownError');
  return foodResponse({ error: 'Отзывы временно недоступны. Попробуйте ещё раз.' }, 503);
}
async function vendor(value: unknown) {
  let id: string; try { id = foodVendorId(value); } catch (error) { throw new FoodReviewError((error as Error).message); }
  const data = await getClientDirectory();
  if (!data.vendorIds.includes(id)) throw new FoodReviewError('Заведение не найдено', 404);
  return id;
}
const visible = 'r.deleted_at IS NULL AND u.is_active=TRUE';
const select = 'SELECT r.*,u.display_name,u.avatar_url FROM foodcourt_reviews r JOIN chat_users u ON u.id=r.user_id';
function serialize(row: RowDataPacket): FoodReview {
  return { id: Number(row.id), vendorId: row.vendor_id, userId: Number(row.user_id), name: chatDisplayName(row.display_name), avatar: row.avatar_url,
    stars: Number(row.stars), text: row.body, year: Number(row.review_year), createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString() };
}
export async function getFoodRatings(): Promise<FoodRatingsFeed> {
  const year = foodReviewYear(), data = await getClientDirectory();
  const [rows] = await getPool().execute<RowDataPacket[]>(`SELECT r.vendor_id,COUNT(*) AS total,SUM(r.review_year=?) AS votes,AVG(CASE WHEN r.review_year=? THEN r.stars END) AS average FROM foodcourt_reviews r JOIN chat_users u ON u.id=r.user_id WHERE ${visible} GROUP BY r.vendor_id`, [year, year]);
  const byId = new Map(rows.map(row => [row.vendor_id, row]));
  return { year, ratings: data.vendorIds.map(vendorId => { const row = byId.get(vendorId); return { vendorId, year, average: row?.average == null ? null : Number(row.average), count: Number(row?.votes || 0), totalReviews: Number(row?.total || 0) }; }) };
}
async function rating(id: string): Promise<FoodRating> {
  const year = foodReviewYear();
  const [rows] = await getPool().execute<RowDataPacket[]>(`SELECT COUNT(*) AS total,SUM(r.review_year=?) AS votes,AVG(CASE WHEN r.review_year=? THEN r.stars END) AS average FROM foodcourt_reviews r JOIN chat_users u ON u.id=r.user_id WHERE r.vendor_id=? AND ${visible}`, [year, year, id]);
  return { vendorId: id, year, average: rows[0].average == null ? null : Number(rows[0].average), count: Number(rows[0].votes || 0), totalReviews: Number(rows[0].total || 0) };
}
export async function listFoodReviews(request: Request): Promise<FoodReviewsPage> {
  const params = new URL(request.url).searchParams, id = await vendor(params.get('vendorId'));
  let before: number | null; try { before = chatId(params.get('before')); } catch { throw new FoodReviewError('Неверная страница отзывов'); }
  const [rows] = await getPool().execute<RowDataPacket[]>(`${select} WHERE r.vendor_id=? AND ${visible}${before ? ' AND r.id<?' : ''} ORDER BY r.id DESC LIMIT 31`, before ? [id, before] : [id]);
  const page = rows.slice(0, 30);
  return { vendorId: id, reviews: page.map(serialize), hasMore: rows.length > 30, nextBefore: rows.length > 30 ? Number(page.at(-1)!.id) : null };
}
export async function myFoodReview(request: Request) {
  const user = await requireChatUser(request), id = await vendor(new URL(request.url).searchParams.get('vendorId')), year = foodReviewYear();
  const [rows] = await getPool().execute<RowDataPacket[]>(`${select} WHERE r.vendor_id=? AND r.user_id=? AND r.review_year=? AND ${visible}`, [id, user.id, year]);
  return { vendorId: id, year, review: rows[0] ? serialize(rows[0]) : null };
}
export async function saveFoodReview(request: Request) {
  const user = await requireChatUser(request);
  const raw = await readRequestJson(request, 16000);
  let input; try { input = readFoodReviewInput(raw); } catch (error) { throw new FoodReviewError((error as Error).message); }
  const id = await vendor(input.vendorId), year = foodReviewYear();
  if (input.year !== year) throw new FoodReviewError('Начался новый год. Обновите рейтинг и отправьте отзыв ещё раз.', 409);
  consumeRateLimit('food-review-save', String(user.id), 12, 60_000);
  consumeRateLimit('food-review-source', requestSource(request.headers), 1000, 60_000);
  // One atomic upsert couples the rating and mandatory review. A retry never duplicates either.
  await getPool().execute<ResultSetHeader>(`INSERT INTO foodcourt_reviews(vendor_id,review_year,user_id,stars,body) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE stars=IF(moderated_at IS NULL,VALUES(stars),stars),body=IF(moderated_at IS NULL,VALUES(body),body),deleted_at=IF(moderated_at IS NULL,NULL,deleted_at),updated_at=IF(moderated_at IS NULL,CURRENT_TIMESTAMP(3),updated_at)`, [id, year, user.id, input.stars, input.text]);
  const [rows] = await getPool().execute<RowDataPacket[]>(`${select} WHERE r.vendor_id=? AND r.review_year=? AND r.user_id=?`, [id, year, user.id]);
  if (rows[0].moderated_at) throw new FoodReviewError('Этот отзыв скрыт модератором', 403);
  return { review: serialize(rows[0]), rating: await rating(id) };
}
export async function deleteFoodReview(request: Request, rawId: string) {
  const user = await requireChatUser(request); let id: number | null;
  try { id = chatId(rawId); } catch { throw new FoodReviewError('Отзыв не найден', 404); }
  const [rows] = await getPool().execute<RowDataPacket[]>('SELECT vendor_id FROM foodcourt_reviews WHERE id=? AND user_id=? AND deleted_at IS NULL', [id, user.id]);
  if (!rows[0]) throw new FoodReviewError('Отзыв не найден', 404);
  await getPool().execute("UPDATE foodcourt_reviews SET body='',deleted_at=NOW(),updated_at=CURRENT_TIMESTAMP(3) WHERE id=? AND user_id=?", [id, user.id]);
  return { ok: true, rating: await rating(rows[0].vendor_id) };
}
export async function reportFoodReview(request: Request) {
  const user = await requireChatUser(request), input = await readRequestJson(request, 2048);
  let id: number | null; try { id = chatId((input as { reviewId?: unknown })?.reviewId); } catch { throw new FoodReviewError('Отзыв не найден', 404); }
  if (!id) throw new FoodReviewError('Отзыв не найден', 404);
  consumeRateLimit('food-review-report', String(user.id), 20, 60_000);
  const [rows] = await getPool().execute<RowDataPacket[]>('SELECT id FROM foodcourt_reviews WHERE id=? AND deleted_at IS NULL', [id]);
  if (!rows[0]) throw new FoodReviewError('Отзыв не найден', 404);
  await getPool().execute('INSERT IGNORE INTO foodcourt_review_reports(review_id,user_id) VALUES(?,?)', [id, user.id]);
  return { ok: true };
}
