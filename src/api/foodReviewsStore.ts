import { apiFetch } from './apiFetch';
import { foodReviewYear, readFoodReviewInput, type FoodRating, type FoodRatingsFeed, type FoodReview, type FoodReviewResult, type FoodReviewsPage } from '../../shared/food-reviews';

export type FoodSession = { user: { id: number; name?: string; avatar?: string | null } | null; csrf?: string; bearer?: string | null; loginAvailable?: boolean };
export type FoodVendorReviews = { reviews: FoodReview[] | null; mine: FoodReview | null; mineLoaded: boolean; loading: boolean; loadingMore: boolean; hasMore: boolean; nextBefore: number | null; saving: boolean; error: string | null };
type Snapshot = { feed: FoodRatingsFeed | null; loading: boolean; error: string | null; session: FoodSession | null; vendors: Record<string, FoodVendorReviews> };
export const EMPTY_FOOD_REVIEWS: FoodVendorReviews = { reviews: null, mine: null, mineLoaded: false, loading: false, loadingMore: false, hasMore: false, nextBefore: null, saving: false, error: null };

async function read<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(body?.error || 'Отзывы временно недоступны. Попробуйте ещё раз.'), { status: response.status });
  return body as T;
}
function message(error: unknown) { return error instanceof TypeError || (error as Error)?.name === 'AbortError' ? 'Проверьте подключение к интернету и попробуйте ещё раз.' : error instanceof Error ? error.message : 'Не удалось загрузить отзывы'; }

/** Shared by badges and detail screens. Review bodies and personal ratings stay in memory. */
export function createFoodReviewsStore({ request = apiFetch, now = Date.now }: { request?: typeof apiFetch; now?: () => number } = {}) {
  let state: Snapshot = { feed: null, loading: false, error: null, session: null, vendors: {} };
  let epoch = 0, revision = 0, feedAt = 0, feedRequest: Promise<void> | null = null;
  const listeners = new Set<() => void>(), reads = new Map<string, Promise<void>>(), mineReads = new Map<string, Promise<void>>();
  const publish = (patch: Partial<Snapshot>) => { state = { ...state, ...patch }; for (const listener of listeners) listener(); };
  const current = (id: string) => state.vendors[id] || EMPTY_FOOD_REVIEWS;
  const patchVendor = (id: string, patch: Partial<FoodVendorReviews>) => publish({ vendors: { ...state.vendors, [id]: { ...current(id), ...patch } } });
  const headers = () => ({ Accept: 'application/json', 'Content-Type': 'application/json', ...(state.session?.bearer ? { Authorization: `Bearer ${state.session.bearer}` } : {}), ...(state.session?.csrf ? { 'X-Chat-CSRF': state.session.csrf } : {}) });
  const accountChanged = () => Object.assign(new Error('Профиль изменился. Откройте отзыв ещё раз.'), { status: 401 });
  function setSession(session: FoodSession | null) {
    const changed = state.session?.user?.id !== session?.user?.id;
    const credentialsChanged = state.session?.bearer !== session?.bearer || state.session?.csrf !== session?.csrf;
    if (!changed && !credentialsChanged && state.session?.user?.name === session?.user?.name) return;
    if (changed || credentialsChanged) { epoch++; mineReads.clear(); }
    publish({ session, ...(changed || credentialsChanged ? { vendors: Object.fromEntries(Object.entries(state.vendors).map(([id, vendor]) => [id, { ...vendor, mine: null, mineLoaded: false, saving: false, error: null }])) } : {}) });
  }
  function refreshRatings(force = false): Promise<void> {
    if (feedRequest) return feedRequest;
    if (!force && state.feed?.year === foodReviewYear(new Date(now())) && now() - feedAt < 30_000) return Promise.resolve();
    const version = revision;
    publish({ loading: true, error: null });
    feedRequest = (async () => {
      try { const feed = await read<FoodRatingsFeed>(await request('/foodcourt/ratings', { headers: { Accept: 'application/json' } })); if (version === revision) { feedAt = now(); publish({ feed, error: null }); } }
      catch (error) { publish({ error: message(error) }); }
      finally { feedRequest = null; publish({ loading: false }); if (version !== revision) void refreshRatings(true); }
    })();
    return feedRequest;
  }
  function refreshReviews(id: string, more = false): Promise<void> {
    if (reads.has(id)) return reads.get(id)!;
    const previous = current(id), before = more ? previous.nextBefore : null;
    if (more && (!before || !previous.hasMore)) return Promise.resolve();
    const version = revision;
    patchVendor(id, { loading: !more, loadingMore: more, error: null });
    const task = (async () => {
      try {
        const page = await read<FoodReviewsPage>(await request(`/foodcourt/reviews?vendorId=${encodeURIComponent(id)}${before ? `&before=${before}` : ''}`, { headers: { Accept: 'application/json' } }));
        if (version !== revision) return;
        const rows = more ? [...(current(id).reviews || []), ...page.reviews] : page.reviews;
        patchVendor(id, { reviews: [...new Map(rows.map(row => [row.id, row])).values()], hasMore: page.hasMore, nextBefore: page.nextBefore, error: null });
      } catch (error) { patchVendor(id, { error: message(error) }); }
      finally { reads.delete(id); patchVendor(id, { loading: false, loadingMore: false }); if (version !== revision) void refreshReviews(id); }
    })(); reads.set(id, task); return task;
  }
  function refreshMine(id: string): Promise<void> {
    if (!state.session?.user) return Promise.resolve();
    if (mineReads.has(id)) return mineReads.get(id)!;
    const accountEpoch = epoch, version = revision;
    const task = (async () => {
      try {
        const value = await read<{ review: FoodReview | null; year: number }>(await request(`/foodcourt/reviews/mine?vendorId=${encodeURIComponent(id)}`, { credentials: 'include', headers: headers() }));
        if (epoch === accountEpoch && version === revision) patchVendor(id, { mine: value.review, mineLoaded: true });
      } catch (error) { if (epoch === accountEpoch) patchVendor(id, { error: message(error) }); }
      finally { if (epoch === accountEpoch) { mineReads.delete(id); if (version !== revision) void refreshMine(id); } }
    })(); mineReads.set(id, task); return task;
  }
  function applyRating(rating: FoodRating) {
    const feed = state.feed;
    if (feed && feed.year === rating.year) publish({ feed: { ...feed, ratings: [...feed.ratings.filter(item => item.vendorId !== rating.vendorId), rating] } });
    else { feedAt = 0; void refreshRatings(true); }
  }
  async function save(id: string, stars: number, text: string) {
    if (!state.session?.user) throw Object.assign(new Error('Войдите, чтобы оставить отзыв'), { status: 401 });
    if (current(id).saving) throw new Error('Отзыв уже отправляется');
    const input = readFoodReviewInput({ vendorId: id, stars, text, year: state.feed?.year ?? foodReviewYear(new Date(now())) }), accountEpoch = epoch;
    patchVendor(id, { saving: true, error: null });
    try {
      const value = await read<FoodReviewResult>(await request('/foodcourt/reviews', { method: 'POST', credentials: 'include', headers: headers(), body: JSON.stringify(input) }));
      if (epoch !== accountEpoch) throw accountChanged();
      revision++; applyRating(value.rating);
      patchVendor(id, { mine: value.review, mineLoaded: true, reviews: [value.review, ...(current(id).reviews || []).filter(row => row.id !== value.review.id)].sort((a, b) => b.id - a.id) });
      return value;
    } catch (error) { if (epoch === accountEpoch) { patchVendor(id, { error: message(error) }); if ((error as { status?: number }).status === 409) void refreshRatings(true); } throw error; }
    finally { if (epoch === accountEpoch) patchVendor(id, { saving: false }); }
  }
  async function remove(id: string, reviewId: number) {
    const accountEpoch = epoch;
    const value = await read<{ rating: FoodRating }>(await request(`/foodcourt/reviews/${reviewId}`, { method: 'DELETE', credentials: 'include', headers: headers() }));
    if (epoch !== accountEpoch) throw accountChanged();
    revision++; applyRating(value.rating);
    patchVendor(id, { reviews: current(id).reviews?.filter(row => row.id !== reviewId) ?? null, ...(current(id).mine?.id === reviewId ? { mine: null, mineLoaded: true } : {}) });
  }
  async function report(reviewId: number) { await read(await request('/foodcourt/reviews/report', { method: 'POST', credentials: 'include', headers: headers(), body: JSON.stringify({ reviewId }) })); }
  return { subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }, getSnapshot: () => state, setSession, refreshRatings, refreshReviews, refreshMine, save, remove, report };
}
export const foodReviewsStore = createFoodReviewsStore();
