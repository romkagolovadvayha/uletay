import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useCommunityAuth } from '../context/CommunityAuthContext';
import { useFoodReviewEditor } from '../hooks/useFoodReviewEditor';
import { foodReviewsStore } from '../api/foodReviewsStore';
import { FOOD_REVIEW_MAX_LENGTH, FOOD_REVIEW_TIME_ZONE, foodReviewYear, formatFoodRating, formatReviewCount } from '../../shared/food-reviews';
import { festivalNative as f } from '../theme/native-festival';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import { LiquidDialog } from './LiquidDialog';
import { RatingStars } from './RatingStars';
import { NativeButton } from './festival-native/native-controls';
import { MotionPressable } from './MotionPressable';

export function FoodCourtReviews({ vendorId, name }: { vendorId: string; name: string }) {
  const editor = useFoodReviewEditor(vendorId), auth = useCommunityAuth(), { vendor, rating, session } = editor;
  const ratingYear = rating?.year ?? editor.feed?.year ?? foodReviewYear();
  const reviewsLabel = `${rating ? `${formatReviewCount(rating.totalReviews)} · ` : ''}${ratingYear} год`;
  const [reported, setReported] = useState<number[]>([]), [deleting, setDeleting] = useState<number | null>(null), [notice, setNotice] = useState('');
  const act = async (action: () => Promise<void>, message = '') => { try { editor.setError(''); await action(); setNotice(message); } catch (failure) { editor.setError((failure as Error).message); } };
  const action = (label: string, onPress: () => void, disabled = false) => <MotionPressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, opacity: disabled ? 0.6 : 1 }}><Text style={[f.muted, { color: colors.primary }]}>{label}</Text></MotionPressable>;
  return <View style={styles.rating}>
    {rating?.average != null ? <View style={styles.number}><Text style={[f.display, { fontSize: 40, lineHeight: 44, color: colors.primary }]}>{formatFoodRating(rating.average)}</Text><Text style={f.muted}>из 5</Text></View> : null}
    <RatingStars value={vendor.mine?.stars || 0} onChange={stars => { if (auth.requireLogin()) editor.choose(stars); }} />
    <MotionPressable accessibilityRole="button" accessibilityLabel={`Отзывы: ${reviewsLabel}`} onPress={() => { editor.setError(''); setNotice(''); editor.setMode('reviews'); }} style={styles.reviewsLink}><Ionicons name="chatbubble-outline" size={18} color={colors.primary} /><Text style={[f.muted, { color: colors.primary }]}>{reviewsLabel}</Text></MotionPressable>
    {editor.feedError ? <><Text style={styles.error}>{editor.feedError}</Text>{action('Повторить', () => void foodReviewsStore.refreshRatings(true))}</> : null}
    <LiquidDialog open={editor.focused && editor.mode !== null} onClose={editor.close} title={editor.mode === 'compose' ? 'Ваш отзыв' : 'Отзывы'} description={name} variant="sheet">
      {editor.mode === 'compose' ? <View style={{ gap: 12, paddingTop: 24 }}>
        <RatingStars value={editor.stars} onChange={editor.setStars} disabled={vendor.saving} celebrateOnMount />
        <Text style={f.body}>Как вам это заведение?</Text>
        <TextInput accessibilityLabel="Текст отзыва" multiline value={editor.draft} onChangeText={editor.changeDraft} maxLength={FOOD_REVIEW_MAX_LENGTH} editable={!vendor.saving} placeholder="Расскажите о еде, обслуживании и впечатлениях" placeholderTextColor="#bfb2bc" underlineColorAndroid="transparent" textAlignVertical="top" style={styles.input} />
        <Text style={f.muted}>Оценка публикуется вместе с отзывом. Один отзыв за год — его можно изменить.</Text>
        {editor.error || vendor.error ? <Text accessibilityRole="alert" style={styles.error}>{editor.error || vendor.error}</Text> : null}
        {editor.authRequired ? action('Обновить вход', () => { void auth.refresh().then(() => { if (!foodReviewsStore.getSnapshot().session?.user) { editor.setMode(null); auth.requireLogin(); } else void foodReviewsStore.refreshMine(vendorId); }); }) : null}
        {!vendor.mineLoaded ? vendor.error ? action('Повторить загрузку вашего отзыва', () => void foodReviewsStore.refreshMine(vendorId)) : <Text style={f.muted}>Загружаем ваш отзыв…</Text> : null}
        <NativeButton label={vendor.saving ? 'Отправляем…' : vendor.mine ? 'Сохранить отзыв' : 'Опубликовать отзыв'} primary disabled={vendor.saving || !editor.draft.trim() || !vendor.mineLoaded || !editor.stars} onPress={() => void editor.submit()} />
      </View> : editor.mode === 'reviews' ? <View style={{ gap: 16 }}>
        <Text style={f.muted}>Отзывы за всё время. Рейтинг — по оценкам за {editor.feed?.year || 'текущий'} год.</Text>
        <NativeButton label={vendor.mine ? 'Изменить мой отзыв' : 'Написать отзыв'} onPress={() => { if (!session?.user) { editor.setMode(null); auth.requireLogin(); } else editor.choose(vendor.mine?.stars || 5); }} />
        {notice ? <Text accessibilityLiveRegion="polite" style={f.muted}>{notice}</Text> : null}
        {editor.error || vendor.error ? <><Text style={styles.error}>{editor.error || vendor.error}</Text>{action('Повторить', () => void foodReviewsStore.refreshReviews(vendorId))}</> : null}
        {vendor.reviews === null && !vendor.error ? <Text style={f.muted}>Загружаем отзывы…</Text> : vendor.reviews?.length === 0 ? <Text style={f.muted}>Отзывов пока нет. Поделитесь первым впечатлением.</Text> : null}
        {vendor.reviews?.map(review => <View key={review.id} style={styles.review}>
          <View style={styles.reviewHeader}>{review.avatar ? <Image source={{ uri: review.avatar }} style={styles.avatar} /> : <View style={styles.avatar}><Text style={f.body}>{review.name.slice(0, 1)}</Text></View>}<View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={[f.body, appFont('semiBold'), { fontSize: 13 }]}>{review.name}{review.userId === session?.user?.id ? ' · Вы' : ''}</Text><Text style={[f.muted, { fontSize: 10 }]}>{new Date(review.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: FOOD_REVIEW_TIME_ZONE })}</Text></View></View>
          <View style={{ alignItems: 'flex-start' }}><RatingStars value={review.stars} small /></View>
          <Text style={f.body}>{review.text}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{review.userId === session?.user?.id ? <>{review.year === editor.feed?.year ? action('Изменить', () => editor.choose(review.stars)) : null}{action('Удалить', () => setDeleting(review.id))}</> : action(reported.includes(review.id) ? 'Жалоба отправлена' : 'Пожаловаться', () => { if (auth.requireLogin()) void act(async () => { await foodReviewsStore.report(review.id); setReported(previous => [...previous, review.id]); }, 'Жалоба отправлена модератору'); }, reported.includes(review.id))}</View>
        </View>)}
        {vendor.hasMore ? <NativeButton label={vendor.loadingMore ? 'Загружаем…' : 'Предыдущие отзывы'} disabled={vendor.loadingMore} onPress={() => void foodReviewsStore.refreshReviews(vendorId, true)} /> : null}
      </View> : null}
    </LiquidDialog>
    <LiquidDialog open={deleting !== null} onClose={() => setDeleting(null)} title="Удалить отзыв?" description="Отзыв и его оценка будут удалены из рейтинга." actions={[{ label: 'Отмена', onPress: () => setDeleting(null) }, { label: 'Удалить', tone: 'destructive', onPress: () => { const id = deleting!; setDeleting(null); void act(() => foodReviewsStore.remove(vendorId, id)); } }]} />
  </View>;
}
const styles = StyleSheet.create({
  rating: { alignItems: 'center', gap: 4, paddingTop: 8, paddingBottom: 20 },
  reviewsLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 8 },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  input: { ...appFont('regular'), fontSize: 16, lineHeight: 24, color: colors.text, backgroundColor: 'rgba(255,255,255,.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,.17)', borderRadius: 16, padding: 14, minHeight: 140, maxHeight: 220 },
  error: { ...appFont('regular'), fontSize: 13, lineHeight: 20, color: '#ffc1cf' },
  review: { alignSelf: 'stretch', gap: 10, padding: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.06)' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.1)', alignItems: 'center', justifyContent: 'center' },
});
