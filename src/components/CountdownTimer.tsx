import { ios, webStyle } from '../theme/ios';
import React from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { useNow } from '../hooks/useNow';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { appFont, typography } from '../theme/typography';
import { homeHero } from '../theme/homeHero';
import { SchedulePerformance } from '../types';
import {
  getCountdown,
  isFestivalFinished,
  isFestivalOngoing,
} from '../utils/scheduleHelpers';

type Props = {
  targetDate: Date;
  festivalStartDate: string;
  festivalEndDate: string;
  performances: SchedulePerformance[];
  compact?: boolean;
  prominent?: boolean;
  textStyle?: StyleProp<TextStyle>;
  showLiveBadge?: boolean;
  showSeconds?: boolean;
  appearance?: 'default' | 'hero';
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function CountdownTimer({
  targetDate,
  festivalStartDate,
  festivalEndDate,
  performances,
  compact = false,
  prominent = false,
  textStyle,
  showLiveBadge = true,
  showSeconds = true,
  appearance = 'default',
}: Props) {
  const now = useNow(showSeconds ? 1000 : 10_000);
  const hero = appearance === 'hero';

  const showFestivalEnded = isFestivalFinished(
    festivalStartDate,
    festivalEndDate,
    performances,
    now,
  );

  if (showFestivalEnded) {
    return (
      <View style={styles.liveContainer}>
        <View style={styles.endedBadge}>
          <Text style={[styles.endedText, hero && styles.heroTitle, textStyle]}>ФЕСТИВАЛЬ ОКОНЧЕН</Text>
        </View>
      </View>
    );
  }

  if (isFestivalOngoing(festivalStartDate, festivalEndDate, now)) {
    return (
      <View style={styles.liveContainer}>
        <Text style={[styles.title, hero && styles.heroTitle, textStyle]}>ФЕСТИВАЛЬ ИДЁТ</Text>
        {showLiveBadge ? <View style={styles.liveBadge}>
          <Text style={[styles.liveText, textStyle]}>LIVE</Text>
        </View> : null}
      </View>
    );
  }

  const countdown = getCountdown(targetDate, now);

  const items = [
    { value: pad(countdown.days), label: 'ДНЕЙ' },
    { value: pad(countdown.hours), label: 'ЧАСОВ' },
    { value: pad(countdown.minutes), label: 'МИНУТ' },
    ...(showSeconds ? [{ value: pad(countdown.seconds), label: 'СЕКУНД' }] : []),
  ];

  return (
    <View style={hero && styles.hero}>
      <Text style={[styles.title, compact && styles.titleCompact, prominent && styles.titleProminent, prominent && compact && styles.titleProminentCompact, hero && styles.heroTitle, hero && homeHero.textShadow, textStyle]}>ДО ФЕСТИВАЛЯ</Text>
      <View style={styles.row}>
        {items.map((item, index) => (
          <React.Fragment key={item.label}>
            <View style={styles.cell}>
              <Text style={[styles.value, compact && styles.valueCompact, prominent && styles.valueProminent, prominent && compact && styles.valueProminentCompact, hero && styles.heroValue, hero && homeHero.textShadow, textStyle]}>{item.value}</Text>
              <Text style={[styles.label, compact && styles.labelCompact, prominent && styles.labelProminent, hero && styles.heroLabel, hero && homeHero.textShadow, textStyle]}>{item.label}</Text>
            </View>
            {index < items.length - 1 ? (
              <View style={[styles.divider, (compact || hero) && styles.dividerCompact]} />
            ) : null}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', maxWidth: homeHero.countdown.maxWidth, alignSelf: 'center' },
  heroTitle: { ...appFont('medium'), ...(Platform.OS !== 'web' ? { includeFontPadding: false } : {}), fontSize: 13, lineHeight: homeHero.countdown.titleLineHeight, letterSpacing: 1.3, color: '#d2c3cc', textAlign: 'center', marginBottom: homeHero.countdown.titleBottom },
  heroValue: { ...(Platform.OS !== 'web' ? { includeFontPadding: false } : {}), fontFamily: 'FestivalDisplay', ...(Platform.OS === 'web' ? { fontWeight: '900' as const, fontStyle: 'italic' as const } : { fontWeight: 'normal' as const }), fontSize: homeHero.countdown.valueSize, lineHeight: homeHero.countdown.valueLineHeight, color: colors.primary, marginBottom: 0, letterSpacing: 0, fontVariant: ['tabular-nums'] },
  heroLabel: { ...appFont('regular'), ...(Platform.OS !== 'web' ? { includeFontPadding: false } : {}), fontSize: 11, lineHeight: homeHero.countdown.labelLineHeight, letterSpacing: 0, color: '#c9bac4' },
  title: {
    ...typography.countdownTitle,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md + 2,
  },
  titleCompact: {
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 10,
    ...ios.caption,
  },
  titleProminent: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.4,
    color: colors.text,
    marginBottom: 14,
  },
  titleProminentCompact: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
  },
  value: {
    ...typography.countdownValue,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  valueCompact: {
    fontSize: 24,
    letterSpacing: -0.3,
    marginBottom: 2,
    ...webStyle({ fontSize: 24, lineHeight: 30 }),
  },
  valueProminent: {
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -0.8,
    marginBottom: 4,
  },
  valueProminentCompact: {
    fontSize: 36,
    lineHeight: 42,
  },
  label: {
    ...typography.countdownLabel,
    color: colors.textSecondary,
  },
  labelCompact: {
    fontSize: 9,
    letterSpacing: 0.45,
    ...webStyle({ fontSize: 11, lineHeight: 15, letterSpacing: 0 }),
  },
  labelProminent: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: colors.countdownDivider,
  },
  dividerCompact: {
    height: 27,
  },
  liveContainer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  liveBadge: {
    backgroundColor: colors.liveSurface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 80,
    alignItems: 'center',
  },
  liveText: {
    ...typography.countdownValue,
    color: colors.text,
    fontSize: 18,
    letterSpacing: 1,
  },
  endedBadge: {
    backgroundColor: colors.surfaceGlass,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  endedText: {
    ...typography.countdownValue,
    color: colors.textSecondary,
    fontSize: 16,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
});
