import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFavorites } from '../context/FavoritesContext';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import { LiquidDialog } from './LiquidDialog';
import type { ProgramEvent } from './programEvents';

function EventLine({ event, title }: { event: ProgramEvent; title: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{title}</Text>
      <Text style={styles.artist}>{event.artist}</Text>
      <Text style={styles.meta}>
        {formatDayMonthLabel(event.date)} · {event.startTime}–{event.endTime} · {event.place}
      </Text>
    </View>
  );
}

export function PlanWarningSheet() {
  const { planWarning, resolvePlanWarning } = useFavorites();
  const cancel = () => resolvePlanWarning(false);
  const count = planWarning?.reduce((total, item) => total + item.conflicts.length, 0) ?? 0;
  return (
    <LiquidDialog
      variant="sheet"
      open={!!planWarning}
      title={count ? 'Пересечение в плане' : 'Добавить в план?'}
      onClose={cancel}
      actions={[
        {
          label: count === 1 && planWarning?.length === 1 ? 'Сохранить оба' : count ? 'Сохранить все' : 'Сохранить',
          tone: 'primary',
          onPress: () => resolvePlanWarning(true),
        },
        { label: 'Не добавлять', onPress: cancel },
      ]}
    >
      {planWarning && (
        <View style={styles.list}>
          {planWarning.map(({ candidate, conflicts }) => (
            <React.Fragment key={candidate.key}>
              <EventLine event={candidate} title="Новое событие" />
              {conflicts.map(({ event, minutes }) => (
                <EventLine key={event.key} event={event} title={'В плане · пересечение ' + minutes + ' мин'} />
              ))}
            </React.Fragment>
          ))}
        </View>
      )}
    </LiquidDialog>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { gap: 4, padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)' },
  label: { ...appFont('semiBold'), color: colors.primary, fontSize: 13, lineHeight: 18 },
  artist: { ...appFont('bold'), color: colors.text, fontSize: 18, lineHeight: 23 },
  meta: { ...appFont('medium'), color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
});
