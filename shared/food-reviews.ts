export const FOOD_REVIEW_MAX_LENGTH = 2000;
export const FOOD_REVIEW_TIME_ZONE = 'Europe/Samara';

export type FoodRating = { vendorId: string; year: number; average: number | null; count: number; totalReviews: number };
export type FoodRatingsFeed = { year: number; ratings: FoodRating[] };
export type FoodReview = {
  id: number; vendorId: string; userId: number; name: string; avatar: string | null;
  stars: number; text: string; year: number; createdAt: string; updatedAt: string;
};
export type FoodReviewsPage = { vendorId: string; reviews: FoodReview[]; hasMore: boolean; nextBefore: number | null };
export type FoodReviewResult = { review: FoodReview; rating: FoodRating };
export type FoodReviewInput = { vendorId: string; stars: number; text: string; year: number };

/** Ratings roll over at midnight in the festival's time zone, independently of the announced lineup year. */
export function foodReviewYear(now = new Date()): number {
  return Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: FOOD_REVIEW_TIME_ZONE }).format(now));
}
export function foodVendorId(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 191 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('Выберите заведение');
  return value;
}
export function readFoodReviewInput(value: unknown): FoodReviewInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Неверный формат отзыва');
  const input = value as Record<string, unknown>;
  const vendorId = foodVendorId(input.vendorId);
  if (typeof input.stars !== 'number' || !Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) throw new Error('Выберите оценку от 1 до 5 звёзд');
  if (typeof input.text !== 'string') throw new Error('Напишите отзыв, чтобы поставить оценку');
  const text = input.text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!text) throw new Error('Напишите отзыв, чтобы поставить оценку');
  if ([...text].length > FOOD_REVIEW_MAX_LENGTH) throw new Error(`В отзыве может быть до ${FOOD_REVIEW_MAX_LENGTH} символов`);
  if (typeof input.year !== 'number' || !Number.isInteger(input.year) || input.year < 2000 || input.year > 2100) throw new Error('Обновите рейтинг и попробуйте ещё раз');
  return { vendorId, stars: input.stars, text, year: input.year };
}
export function formatFoodRating(value: number | null): string { return value === null ? '—' : (Math.round((value + Number.EPSILON) * 10) / 10).toFixed(1); }
export function formatFoodVoteCount(value: number): string {
  const word = value % 100 >= 11 && value % 100 <= 14 ? 'оценок' : value % 10 === 1 ? 'оценка' : value % 10 >= 2 && value % 10 <= 4 ? 'оценки' : 'оценок';
  return `${value.toLocaleString('ru')} ${word}`;
}
export function formatReviewCount(value: number): string {
  const word = value % 100 >= 11 && value % 100 <= 14 ? 'отзывов' : value % 10 === 1 ? 'отзыв' : value % 10 >= 2 && value % 10 <= 4 ? 'отзыва' : 'отзывов';
  return `${value.toLocaleString('ru')} ${word}`;
}
