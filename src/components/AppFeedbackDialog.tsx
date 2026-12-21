import React, { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { FEEDBACK_MAX_LENGTH, parseAppFeedback, type AppFeedbackInput } from '../../shared/app-engagement';
import { apiFetchJson } from '../api/apiFetch';
import { colors } from '../theme/colors';
import { festivalNative as f } from '../theme/native-festival';
import { appFont } from '../theme/typography';
import { markReviewHandled } from '../utils/appReview.native';
import { getAppStore, getInstalledVersion } from '../utils/appStore.native';
import { LiquidDialog } from './LiquidDialog';
import { RatingStars } from './RatingStars';
import { NativeButton } from './festival-native/native-controls';

type Props = { open: boolean; onClose: () => void; onSent: () => void };

export function AppFeedbackDialog({ open, onClose, onSent }: Props) {
  const focused = useIsFocused();
  const [rating, setRating] = useState(0);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const pending = useRef<AppFeedbackInput | null>(null);
  const question = !rating ? 'Комментарий' : rating < 5 ? 'Что помешало? Что можно улучшить?' : 'Что понравилось больше всего?';
  const comment = draft.trim().replace(/\r\n?/g, '\n');
  const canSend = rating > 0 && !!comment && draft.length <= FEEDBACK_MAX_LENGTH;

  const send = async () => {
    if (sending.current || !canSend) return;
    // An interrupted response can arrive after the server saved the message.
    // Reuse the same ID for retries of that exact draft only.
    if (pending.current?.rating !== rating || pending.current.comment !== comment) {
      pending.current = parseAppFeedback({
        rating, comment, store: getAppStore(), version: getInstalledVersion(),
        requestId: `feedback_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      });
    }
    if (!pending.current) {
      setError('Не удалось подготовить сообщение. Проверь текст и попробуй снова.');
      return;
    }
    sending.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      const { response, payload } = await apiFetchJson('/app-feedback', {
        method: 'POST', credentials: 'omit', replaySafe: true,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(pending.current),
      });
      if (response.status === 429) {
        setError('Слишком много сообщений. Попробуй отправить чуть позже.');
        return;
      }
      if (!response.ok || !payload || typeof payload !== 'object' || !('ok' in payload) || payload.ok !== true) {
        setError('Не удалось отправить сообщение. Попробуй ещё раз.');
        return;
      }
      pending.current = null;
      setDraft('');
      setRating(0);
      onSent();
    } catch {
      setError('Не удалось отправить сообщение. Проверь соединение и попробуй ещё раз.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <LiquidDialog variant="sheet" open={open && focused} title="Написать команде"
      onClose={() => { Keyboard.dismiss(); onClose(); }}>
      <Text style={f.muted}>Сообщение увидит только команда «Улетая». Мы его не публикуем. Не указывай личные данные.</Text>
      <View style={styles.question}>
        <Text style={[f.body, styles.label]}>Насколько удобно пользоваться приложением?</Text>
        <RatingStars value={rating} disabled={busy} onChange={value => { void markReviewHandled(); setRating(value); setError(''); }}/>
      </View>
      <Text accessibilityLiveRegion="polite" style={f.body}>{question}</Text>
      <TextInput
        accessibilityLabel={question} accessibilityHint="Комментарий обязателен"
        placeholder="Комментарий (обязательно)" placeholderTextColor="#bfb2bc"
        value={draft} onChangeText={value => { setDraft(value); setError(''); }}
        editable={!busy} maxLength={FEEDBACK_MAX_LENGTH} multiline textAlignVertical="top"
        underlineColorAndroid="transparent" style={styles.input}
      />
      <Text style={[f.muted, styles.counter]}>{draft.length} / {FEEDBACK_MAX_LENGTH}</Text>
      {error ? <Text accessibilityRole="alert" style={[f.body, styles.error]}>{error}</Text> : null}
      <NativeButton primary label={busy ? 'Отправляем…' : 'Отправить команде'}
        disabled={!canSend} busy={busy} onPress={() => void send()}/>
    </LiquidDialog>
  );
}

const styles = StyleSheet.create({
  question: { gap: 4, paddingTop: 8 },
  label: { ...appFont('semiBold'), textAlign: 'center' },
  input: {
    ...appFont('regular'), color: colors.text, fontSize: 16, lineHeight: 22, height: 118,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 1,
    borderColor: colors.borderStrong, backgroundColor: 'rgba(255,255,255,.06)',
  },
  counter: { textAlign: 'right', marginTop: -6 },
  error: { color: '#ffc1cf' },
});
