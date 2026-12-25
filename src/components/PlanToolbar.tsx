import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFavorites } from '../context/FavoritesContext';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import type { PlanSlot } from '../utils/planChanges';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import { LiquidDialog } from './LiquidDialog';
import { MotionPressable } from './MotionPressable';
import { PlanShareButton } from './PlanShareButton';

function slotText(slot: PlanSlot) {
  return formatDayMonthLabel(slot.date) + ' · ' + slot.startTime + '–' + slot.endTime + ' · ' + slot.place;
}

export function PlanToolbar({ visibleCount }: { visibleCount?: number }) {
  const { planChanges, planEvents } = useFavorites();
  const [open, setOpen] = useState(false);
  // Keep the comparison link active even when the visitor hasn't saved anything yet.
  if (!planEvents.length && !planChanges.length) return <PlanShareButton />;
  return (
    <View style={styles.toolbar}>
      {planChanges.length ? (
        <MotionPressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.changes}>
          <Text style={styles.label}>Изменения · {planChanges.length}</Text>
        </MotionPressable>
      ) : (
        <Text style={styles.count}>
          {visibleCount !== undefined && visibleCount < planEvents.length
            ? `Показано ${visibleCount} из ${planEvents.length}`
            : `Всего в плане · ${planEvents.length}`}
        </Text>
      )}
      <PlanShareButton />
      <LiquidDialog variant="sheet" open={open} onClose={() => setOpen(false)} title="Изменения в плане">
        {open && planChanges.map((change, index) => (
          <View key={change.key + ':' + index} style={styles.row}>
            <Text style={styles.artist}>{change.artist}</Text>
            <Text style={styles.old}>Было · {slotText(change.previous)}</Text>
            <Text style={styles.current}>Стало · {slotText(change.current)}</Text>
          </View>
        ))}
      </LiquidDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  changes: { justifyContent: 'center', minHeight: 44 },
  count: { ...appFont('medium'), fontSize: 14, lineHeight: 18, color: colors.textSecondary },
  label: { ...appFont('semiBold'), fontSize: 14, lineHeight: 18, color: colors.primary },
  row: { gap: 6, padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)' },
  artist: { ...appFont('bold'), fontSize: 18, lineHeight: 23, color: colors.text },
  old: { ...appFont('regular'), fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  current: { ...appFont('semiBold'), fontSize: 14, lineHeight: 20, color: colors.primary },
});
