import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DeferredIonicons } from '../DeferredIonicons';
import { MotionPressable } from '../MotionPressable';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import type { SchedulePerformance } from '../../types';
import { getFestivalDateString } from '../../utils/festivalTime';
import { getEventTiming, getEndDateTime, parseDateTime } from '../../utils/performanceTime';
import { formatDayMonthLabel, getNextPerformance } from '../../utils/scheduleHelpers';

type Props = {
  schedule: SchedulePerformance[];
  stageId: string;
  now: Date;
  live?: SchedulePerformance;
  onOpen: (id: string) => void;
  onProgram: () => void;
};

export function MapStageProgram({ schedule, stageId, now, live, onOpen, onProgram }: Props) {
  const next = getNextPerformance(schedule.filter(item => item.stageId === stageId), now);
  if (!live && !next && !schedule.some(item=>item.stageId===stageId)) return null;
  const progress = live && getEventTiming(
    parseDateTime(live.date, live.startTime),
    getEndDateTime(live.date, live.startTime, live.endTime),
    now,
  ).progress;
  return (
    <View style={styles.panel}>
      {live && (
        <MotionPressable accessibilityRole="button" accessibilityLabel={'Сейчас выступает ' + live.artist}
          onPress={() => onOpen(live.id)} style={styles.row}>
          <View style={styles.content}>
            <View style={styles.line}>
              <Text style={styles.live}>LIVE</Text>
              <Text style={styles.when}>{live.startTime}–{live.endTime}</Text>
            </View>
            <Text style={styles.artist}>{live.artist}</Text>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${(progress ?? 0) * 100}%` }]} />
            </View>
          </View>
          <DeferredIonicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </MotionPressable>
      )}
      {next && (
        <MotionPressable accessibilityRole="button" accessibilityLabel={'Далее выступает ' + next.artist + ' в ' + next.startTime}
          onPress={() => onOpen(next.id)} style={styles.row}>
          <View style={styles.content}>
            <Text style={styles.when}>
              {next.date === getFestivalDateString(now) ? 'Далее' : formatDayMonthLabel(next.date)} · {next.startTime}–{next.endTime}
            </Text>
            <Text style={styles.artist}>{next.artist}</Text>
          </View>
          <DeferredIonicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </MotionPressable>
      )}
      <MotionPressable accessibilityRole="button" onPress={onProgram} style={styles.row}>
        <Text style={[styles.when, styles.content, {color:colors.primary}]}>Программа сцены</Text>
        <DeferredIonicons name="arrow-forward" size={18} color={colors.primary} />
      </MotionPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingVertical: 3, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.075)' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44, paddingVertical: 7 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  live: { ...typography.liveBadge, color: colors.text, backgroundColor: colors.liveSurface, paddingHorizontal: 7, borderRadius: 8 },
  content: { flex: 1, gap: 2 },
  artist: { ...typography.artistName, color: colors.text },
  when: { ...typography.artistStage, color: colors.textSecondary },
  track: { marginTop: 5, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
});
