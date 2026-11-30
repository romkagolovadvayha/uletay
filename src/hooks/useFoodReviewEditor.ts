import { useState } from 'react';
import { foodReviewsStore } from '../api/foodReviewsStore';
import { useFoodReviews } from './useFoodReviews';

export function useFoodReviewEditor(vendorId: string) {
  const [form, setForm] = useState({ owner: '', mode: null as 'compose' | 'reviews' | null, stars: 0, draft: '', error: '', dirty: false, authRequired: false });
  const state = useFoodReviews(vendorId, form.mode === 'reviews');
  const owner = `${vendorId}:${state.session?.user?.id || 'guest'}`;
  if (form.owner !== owner) setForm({ owner, mode: null, stars: 0, draft: '', error: '', dirty: false, authRequired: false });
  const setMode = (mode: typeof form.mode) => setForm(previous => ({ ...previous, mode }));
  const setError = (error: string) => setForm(previous => ({ ...previous, error }));
  const choose = (value: number) => {
    setForm(previous => ({ ...previous, stars: value, draft: previous.dirty ? previous.draft : state.vendor.mine?.text || '', error: '', mode: 'compose', authRequired: false }));
    if (!state.vendor.mineLoaded) void foodReviewsStore.refreshMine(vendorId).then(() => {
      const mine = foodReviewsStore.getSnapshot().vendors[vendorId]?.mine;
      setForm(previous => previous.owner === owner && !previous.dirty ? { ...previous, draft: mine?.text || '' } : previous);
    });
  };
  const submit = async () => {
    setError('');
    try { await foodReviewsStore.save(vendorId, form.stars, form.draft); setForm(previous => previous.owner === owner ? { ...previous, mode: previous.mode === 'compose' ? 'reviews' : previous.mode, dirty: false } : previous); void foodReviewsStore.refreshReviews(vendorId); }
    catch (failure) { setForm(previous => previous.owner === owner ? { ...previous, error: (failure as Error).message, authRequired: [401, 403].includes((failure as { status?: number }).status || 0) } : previous); }
  };
  return { ...state, feedError: state.error, mode: form.owner === owner ? form.mode : null, stars: form.stars, draft: form.draft, error: form.error, authRequired: form.authRequired, setError, choose,
    setStars: (stars: number) => setForm(previous => ({ ...previous, stars })), setMode,
    close: () => setMode(null),
    changeDraft: (draft: string) => setForm(previous => ({ ...previous, dirty: true, draft })), submit };
}
