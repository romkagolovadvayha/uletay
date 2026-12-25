import React, { useState } from 'react';
import { Platform, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SITE_URL } from '../../seo/site';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { festivalNative as f } from '../../theme/native-festival';
import { meetingPath, validMeetingTime, type MeetingPoint } from '../../utils/map/meeting';
import { formatDayMonthLabel } from '../../utils/scheduleHelpers';
import { NativeButton } from '../festival-native/native-controls';
import { FilterTabs } from '../FilterTabs';

type Props = {
  point: MeetingPoint;
  dates: string[];
  editing: boolean;
  onChange: (point: MeetingPoint) => void;
  onPickAgain: () => void;
  onRoute: () => void;
  onLocate?: () => void;
  hasLocation: boolean;
  error?: string | null;
};

export function MeetingPanel({ point, dates, editing, onChange, onPickAgain, onRoute, onLocate, hasLocation, error }: Props) {
  const [feedback, setFeedback] = useState<'copied' | 'manual' | null>(null);
  const { date, time, coordinate } = point;
  const valid = validMeetingTime(time) && dates.includes(date);
  const when = formatDayMonthLabel(date) + ' в ' + time;
  const base = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : SITE_URL;
  const url = base + meetingPath(point);
  const message = 'Встречаемся на «Улетай» ' + when + ' по времени Удмуртии.';
  const webShare = Platform.OS === 'web' && typeof navigator !== 'undefined' && Boolean(navigator.share);
  const share = async () => {
    if (!valid) return;
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message: message + '\n' + url });
      } else if (webShare) {
        await navigator.share({ title: 'Место встречи', text: message, url });
      } else {
        await navigator.clipboard.writeText(url);
        setFeedback('copied');
      }
    } catch (failure) {
      if ((failure as Error)?.name !== 'AbortError') setFeedback('manual');
    }
  };
  return <View style={styles.panel}>
    {editing ? <>
      <FilterTabs label="День встречи" role="radiogroup"
        items={dates.map(day => ({ id: day, label: formatDayMonthLabel(day) }))}
        value={date} onChange={day => { setFeedback(null); onChange({ ...point, date: day }); }} />
      <View style={styles.timeRow}>
        <Text style={[f.body, styles.caption]}>Время встречи{'\n'}по Удмуртии</Text>
        <TextInput value={time} accessibilityLabel="Время встречи по Удмуртии, часы и минуты"
          keyboardType="number-pad" placeholder="ЧЧ:ММ" placeholderTextColor={colors.textMuted}
          selectTextOnFocus returnKeyType="done" style={styles.time}
          onChangeText={value => {
            const digits = value.replace(/\D/g, '').slice(0, 4);
            const next = digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits;
            setFeedback(null);
            onChange({ ...point, time: next });
          }} />
      </View>
      {!valid && <Text style={f.muted}>Введите время от 00:00 до 23:59.</Text>}
      <Text style={f.muted}>В ссылке будут только выбранная точка и время встречи. Ссылка доступна всем, у кого она есть.</Text>
    </> : <>
      <Text style={f.sectionTitle}>{when}</Text>
      <Text style={f.muted}>Время Удмуртии · {coordinate.lat.toFixed(6)}, {coordinate.lng.toFixed(6)}</Text>
      {onLocate && <NativeButton label="Определить моё место" icon="locate-outline" onPress={onLocate} />}
      <NativeButton primary label={hasLocation ? 'Маршрут до встречи' : 'Маршрут от входа'} icon="navigate-outline" onPress={onRoute} />
    </>}
    {error && <Text accessibilityLiveRegion="polite" style={f.muted}>{error}</Text>}
    <NativeButton primary={editing} disabled={!valid} onPress={() => void share()} icon="share-outline"
      label={Platform.OS === 'web' && !webShare ? 'Скопировать ссылку' : 'Поделиться встречей'} />
    {feedback === 'copied' && <Text style={f.muted} accessibilityLiveRegion="polite">Ссылка скопирована</Text>}
    {feedback === 'manual' && <View style={styles.panel}>
      <Text style={f.muted}>Скопируйте ссылку вручную</Text><Text selectable style={f.body}>{url}</Text>
    </View>}
    {editing && <NativeButton label="Переместить метку" onPress={onPickAgain} />}
  </View>;
}

const styles = StyleSheet.create({
  panel: { gap: spacing.md },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  caption: { flex: 1 },
  time: { ...f.sectionTitle, fontVariant: ['tabular-nums'], textAlign: 'center', width: 112, minHeight: 50,
    backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md, borderRadius: 16 },
});
