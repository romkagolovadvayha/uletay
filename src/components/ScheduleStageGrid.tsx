import { ios, webStyle } from '../theme/ios';
import React, { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { MotionPressable } from './MotionPressable';
import { LIVE_LINE_HEIGHT, ScheduleNowLine } from './ScheduleNowLine';
import type { SchedulePerformance, Stage } from '../types';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { getStageColor } from '../config/api';
import { formatFestivalClock } from '../utils/festivalTime';
import { getStageRows } from '../utils/scheduleGrid';
import { ScheduleGridCard } from './ScheduleGridCard';

const ROW_HEIGHT = 116;
const ROW_GAP = 4;

type Props = {
  performances: SchedulePerformance[];
  emptyMessage?: string;
  emptyContent?: React.ReactNode;
  centerStageHeaders?: boolean;
  stages: Stage[];
  selectedDate: string;
  tabVisit?: number;
  now: Date;
  bottomInset?: number;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onPressPerformance: (performanceId: string) => void;
};

export function ScheduleStageGrid({
  performances,
  emptyMessage = 'Нет выступлений в этот день',
  emptyContent,
  centerStageHeaders = false,
  stages,
  selectedDate,
  tabVisit = 0,
  now,
  bottomInset = 0,
  isFavorite,
  onToggleFavorite,
  onPressPerformance,
}: Props) {
  const reduceMotion = useReducedMotion();
  const scrollRef = useRef<ScrollView | null>(null);
  const viewport = useRef({ height: 0, contentReady: false, positioned: false });
  const attachScroll = useCallback((node: ScrollView | null) => {
    scrollRef.current = node;
    viewport.current = { height: 0, contentReady: false, positioned: false };
  }, []);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const gutter = layoutWidth < 360 ? spacing.sm : spacing.lg;
  const cellWidth = (layoutWidth - gutter * 2) / Math.max(1, stages.length);
  const centeredHeaders = centerStageHeaders && performances.length === 0;
  const stageIds = stages.map((stage) => stage.id);
  const { rows, liveRow } = getStageRows(performances, selectedDate, now, stageIds);
  const scrollKey = [tabVisit, selectedDate, ...stageIds].join(':');
  // The round Home button extends above the bottom bar.
  const bottomPadding = bottomInset + (bottomInset > 0 ? spacing.lg : spacing.xs);
  const columns = stages.map((stage, index) => {
    const hasLive = liveRow !== null && rows[liveRow][index]?.status === 'live';
    const first = rows.findIndex((row) => row[index] !== null);
    return {
      stage,
      color: getStageColor(stage.id, stages),
      hasLive,
      target: hasLive ? liveRow : first >= 0 ? first : null,
    };
  });

  function jumpToRow(index: number, animated: boolean) {
    const marker = liveRow !== null && index > liveRow ? LIVE_LINE_HEIGHT : 0;
    scrollRef.current?.scrollTo({ y: index * (ROW_HEIGHT + ROW_GAP) + marker, animated });
  }

  // Either layout callback can arrive first. Position once per scroll view
  // so clock updates and manual scrolling never fight each other.
  function positionOnce() {
    const view = viewport.current;
    if (!view.height || !view.contentReady || view.positioned || !scrollRef.current) return;
    view.positioned = true;
    jumpToRow(liveRow ?? 0, false);
  }

  if (performances.length === 0 && emptyContent === undefined) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  }

  if (layoutWidth === 0) {
    return (
      <View
        style={styles.wrap}
        onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
      />
    );
  }

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
    >
      <View style={[styles.headerRow, { paddingHorizontal: gutter }, centeredHeaders && styles.centeredHeaderRow]}>
        {columns.map(({ stage, color, hasLive, target }) => (
          <MotionPressable
            key={stage.id}
            accessibilityRole="button"
            accessibilityLabel={stage.shortName}
            accessibilityHint={hasLive
              ? 'Перейти к текущему выступлению сцены'
              : 'Перейти к первому выступлению сцены'}
            disabled={target === null}
            onPress={() => {
              if (target !== null) jumpToRow(target, !reduceMotion);
            }}
            style={[styles.stageHeader, { borderTopColor: color }]}
          >
            <View pointerEvents="none" style={[styles.headerBackground, { backgroundColor: color }]} />
            <LinearGradient
              pointerEvents="none"
              colors={[color, 'transparent']}
              style={styles.headerTint}
            />
            <Text style={styles.stageHeaderText} numberOfLines={2}>
              {stage.shortName.toUpperCase()}
            </Text>
          </MotionPressable>
        ))}
      </View>

      {performances.length === 0 ? (
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.empty, styles.emptyCustom, { paddingBottom: spacing.xxxl + bottomInset }]}>
          {emptyContent}
        </ScrollView>
      ) : <ScrollView
        key={scrollKey}
        ref={attachScroll}
        onLayout={({ nativeEvent }) => {
          viewport.current.height = nativeEvent.layout.height;
          positionOnce();
        }}
        onContentSizeChange={(_, height) => {
          viewport.current.contentReady = height > 0;
          positionOnce();
        }}
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        {rows.map((row, index) => (
          <React.Fragment key={index}>
            {index === liveRow && <ScheduleNowLine clock={formatFestivalClock(now)} live />}
            <View style={[styles.row, index < rows.length - 1 && styles.rowGap]}>
              {columns.map(({ stage, color }, column) => {
                const slot = row[column];
                if (!slot) return <View key={stage.id} style={styles.spacer} />;
                const { id } = slot.performance;
                return (
                  <ScheduleGridCard
                    key={id}
                    slot={slot}
                    width={cellWidth}
                    stageColor={color}
                    isFavorite={isFavorite(id)}
                    onToggleFavorite={() => onToggleFavorite(id)}
                    onPress={() => onPressPerformance(id)}
                  />
                );
              })}
            </View>
          </React.Fragment>
        ))}
      </ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 0,
  },
  headerRow: { flexDirection: 'row' },
  centeredHeaderRow: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    paddingHorizontal: 0,
  },
  stageHeader: {
    flex: 1,
    minWidth: 0,
    borderTopWidth: 3,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackground: { ...StyleSheet.absoluteFill, opacity: 0.105 },
  headerTint: { ...StyleSheet.absoluteFill, opacity: 0.14 },
  stageHeaderText: {
    ...typography.tabLabel,
    color: colors.text,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.3,
    textAlign: 'center',
    ...webStyle({ fontSize: 12, lineHeight: 16, letterSpacing: 0 }),
  },
  scroll: {
    flex: 1,
  },
  row: { height: ROW_HEIGHT, flexDirection: 'row' },
  rowGap: { marginBottom: ROW_GAP },
  spacer: { flex: 1, minWidth: 0 },
  empty: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
    ...ios.secondary,
  },
  emptyCustom: { flexGrow: 1, justifyContent: 'center' },
});
