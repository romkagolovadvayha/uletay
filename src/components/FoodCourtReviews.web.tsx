import React, { useState } from 'react';
import { foodReviewsStore } from '../api/foodReviewsStore';
import { useFoodReviewEditor } from '../hooks/useFoodReviewEditor';
import { FOOD_REVIEW_MAX_LENGTH, FOOD_REVIEW_TIME_ZONE, foodReviewYear, formatFoodRating, formatReviewCount } from '../../shared/food-reviews';
import { API_BASE_URL } from '../config/api';
import { LiquidDialog } from './LiquidDialog';
import { FestivalIcon } from './FestivalIcon.web';
import { DeferredIonicons } from './DeferredIonicons';
import { RatingStars } from './RatingStars';

export function FoodCourtReviews({ vendorId, name }: { vendorId: string; name: string }) {
  const editor = useFoodReviewEditor(vendorId), { vendor, rating, session } = editor;
  const ratingYear = rating?.year ?? editor.feed?.year ?? foodReviewYear();
  const reviewsLabel = `${rating ? `${formatReviewCount(rating.totalReviews)} · ` : ''}${ratingYear} год`;
  const [login, setLogin] = useState(false), [reported, setReported] = useState<number[]>([]), [deleting, setDeleting] = useState<number | null>(null), [notice, setNotice] = useState('');
  const canWrite = () => { if (session?.user) return true; setLogin(true); return false; };
  const act = async (action: () => Promise<void>, message = '') => { try { editor.setError(''); await action(); setNotice(message); } catch (failure) { editor.setError((failure as Error).message); } };
  return <section className="fest-food-rating" aria-label={`Оценки и отзывы: ${name}`}>
    {rating?.average != null ? <div className="fest-food-rating-number"><strong>{formatFoodRating(rating.average)}</strong><span>из 5</span></div> : null}
    <RatingStars value={vendor.mine?.stars || 0} onChange={stars => { if (canWrite()) editor.choose(stars); }} />
    <button type="button" className="fest-text-button fest-food-reviews-link" aria-label={`Отзывы: ${reviewsLabel}`} onClick={() => { editor.setError(''); setNotice(''); editor.setMode('reviews'); }}><FestivalIcon name="chat" size={18} />{reviewsLabel}</button>
    {editor.feedError ? <p role="status" className="fest-food-review-error">{editor.feedError} <button type="button" className="fest-text-button" onClick={() => void foodReviewsStore.refreshRatings(true)}>Повторить</button></p> : null}
    <LiquidDialog open={editor.focused && editor.mode !== null} onClose={editor.close} title={editor.mode === 'compose' ? 'Ваш отзыв' : 'Отзывы'} description={name} variant="sheet">
      {editor.mode === 'compose' ? <form className="fest-food-review-form" onSubmit={event => { event.preventDefault(); void editor.submit(); }}>
        <RatingStars value={editor.stars} onChange={editor.setStars} disabled={vendor.saving} />
        <label htmlFor={`food-review-${vendorId}`}>Как вам это заведение?</label>
        <textarea id={`food-review-${vendorId}`} value={editor.draft} onChange={event => editor.changeDraft(event.target.value)} maxLength={FOOD_REVIEW_MAX_LENGTH} required disabled={vendor.saving} placeholder="Расскажите о еде, обслуживании и впечатлениях" rows={5} />
        <small className="fest-muted">Оценка публикуется вместе с отзывом. Один отзыв за год — его можно изменить.</small>
        {editor.error || vendor.error ? <p role="alert" className="fest-food-review-error">{editor.error || vendor.error}</p> : null}
        {editor.authRequired ? <button type="button" className="fest-text-button" onClick={() => setLogin(true)}>Войти заново</button> : null}
        {!vendor.mineLoaded ? <p role="status" className="fest-muted">{vendor.error ? <button className="fest-text-button" type="button" onClick={() => void foodReviewsStore.refreshMine(vendorId)}>Повторить загрузку вашего отзыва</button> : 'Загружаем ваш отзыв…'}</p> : null}
        {!session?.user ? <button type="button" className="fest-button" onClick={() => { editor.setMode(null); setLogin(true); }}>Войти, чтобы отправить отзыв</button> : <button type="submit" className="fest-button" disabled={vendor.saving || !editor.draft.trim() || !vendor.mineLoaded || !editor.stars} aria-busy={vendor.saving}>{vendor.saving ? 'Отправляем…' : vendor.mine ? 'Сохранить отзыв' : 'Опубликовать отзыв'}</button>}
      </form> : editor.mode === 'reviews' ? <div className="fest-food-reviews">
        <p className="fest-muted">Отзывы за всё время. Рейтинг — по оценкам за {editor.feed?.year || 'текущий'} год.</p>
        <button type="button" className="fest-button" onClick={() => { if (canWrite()) editor.choose(vendor.mine?.stars || 5); }}>{vendor.mine ? 'Изменить мой отзыв' : 'Написать отзыв'}</button>
        {notice ? <p role="status" className="fest-muted">{notice}</p> : null}
        {editor.error || vendor.error ? <p role="status" className="fest-food-review-error">{editor.error || vendor.error} <button type="button" className="fest-text-button" onClick={() => void foodReviewsStore.refreshReviews(vendorId)}>Повторить</button></p> : null}
        {vendor.reviews === null && !vendor.error ? <p role="status" className="fest-muted">Загружаем отзывы…</p> : vendor.reviews?.length === 0 ? <p className="fest-muted">Отзывов пока нет. Поделитесь первым впечатлением.</p> : null}
        <div role="feed" aria-label={`Отзывы о ${name}`} aria-busy={vendor.loading}>
          {vendor.reviews?.map(review => <article className="fest-food-review" key={review.id} aria-label={`Отзыв: ${review.name}`}>
            <header>{review.avatar ? <img src={review.avatar} alt="" width="36" height="36" loading="lazy" /> : <span className="fest-food-review-avatar" aria-hidden="true">{review.name.slice(0, 1)}</span>}<div><strong>{review.name}{review.userId === session?.user?.id ? ' · Вы' : ''}</strong><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: FOOD_REVIEW_TIME_ZONE })}</time></div><RatingStars value={review.stars} small /></header>
            <p>{review.text}</p>
            <footer>{review.userId === session?.user?.id ? <>{review.year === editor.feed?.year ? <button type="button" className="fest-text-button" onClick={() => editor.choose(review.stars)}>Изменить</button> : null}<button type="button" className="fest-text-button" onClick={() => setDeleting(review.id)}>Удалить</button></> : <button type="button" className="fest-text-button" disabled={reported.includes(review.id)} onClick={() => { if (canWrite()) void act(async () => { await foodReviewsStore.report(review.id); setReported(previous => [...previous, review.id]); }, 'Жалоба отправлена модератору'); }}>{reported.includes(review.id) ? 'Жалоба отправлена' : 'Пожаловаться'}</button>}</footer>
          </article>)}
        </div>
        {vendor.hasMore ? <button type="button" className="fest-button" disabled={vendor.loadingMore} onClick={() => void foodReviewsStore.refreshReviews(vendorId, true)}>{vendor.loadingMore ? 'Загружаем…' : 'Предыдущие отзывы'}</button> : null}
      </div> : null}
    </LiquidDialog>
    <LiquidDialog open={editor.focused && login} onClose={() => setLogin(false)} title="Поделитесь впечатлением" description="Войдите, чтобы оценить заведение и написать отзыв." variant="sheet">{editor.focused && login?<a className="fest-button fest-vk-login" rel="nofollow" href={`${API_BASE_URL}/chat/auth/vk?returnTo=${encodeURIComponent(window.location.pathname)}`}><DeferredIonicons name="logo-vk" size={28} color="#fff" />Войти через VK</a>:null}</LiquidDialog>
    <LiquidDialog open={deleting !== null} onClose={() => setDeleting(null)} title="Удалить отзыв?" description="Отзыв и его оценка будут удалены из рейтинга." actions={[{ label: 'Отмена', onPress: () => setDeleting(null) }, { label: 'Удалить', tone: 'destructive', onPress: () => { const id = deleting!; setDeleting(null); void act(() => foodReviewsStore.remove(vendorId, id)); } }]} />
  </section>;
}
