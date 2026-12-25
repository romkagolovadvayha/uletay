import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';
import { appFont, typography } from '../theme/typography';
import type { StageSlot } from '../utils/scheduleGrid';
import { CompetitionLabel } from './CompetitionLabel';
import { FavoriteBurst } from './FavoriteBurst';
import { MotionPressable } from './MotionPressable';

type Props = {
  slot: StageSlot;
  width: number;
  stageColor: string;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onPress: () => void;
};

const labels = { past: 'Завершено', next: 'Далее', soon: 'Скоро' };
const surface = ['#332935', '#251b26'] as const;
const liveSurface = ['#49232d', '#311b23'] as const;

export function ScheduleGridCard({
  slot: { performance, status, progress },
  width,
  stageColor,
  isFavorite,
  onToggleFavorite,
  onPress,
}: Props) {
  const { artist, startTime, endTime, isCompetition } = performance;
  const compact = width < 110;
  const inset = compact ? 6 : 9;
  const longestWord = Math.max(...artist.split(/\s+/).map((word) => word.length));
  // Leave the same space for the time and footer even on the narrowest columns.
  const titleWidth = width - 2 * inset;
  const longTitle = width < 150 && (artist.length > 18 || (compact && artist.split(/\s+/).length > 2));
  const fontSize = Math.min(
    longTitle ? 15 : 18,
    Math.max(13, Math.floor(titleWidth / (longestWord * 0.61))),
  );
  const time = `${startTime}–${endTime}`;
  const state = status === 'live' ? `LIVE, прошло ${Math.floor(progress * 100)}%` : labels[status];

  return (
    <LinearGradient
      colors={status === 'live' ? liveSurface : surface}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.65, y: 1 }}
      style={[styles.card, status === 'past' && styles.past]}
    >
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={`${artist}, ${time}${isCompetition ? ', конкурс' : ''}, ${state}`}
        onPress={onPress}
        style={[styles.content, { paddingHorizontal: inset }]}
      >
        <Text
          style={[styles.artist, { fontSize, lineHeight: fontSize + 2 }]}
          numberOfLines={longTitle && !isCompetition ? 3 : 2}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {artist}
        </Text>
        <Text style={styles.time} numberOfLines={1}>{time}</Text>
        {isCompetition && <CompetitionLabel style={styles.competition} />}
        <View style={[styles.footer, { left: inset }]}>
          {status === 'live' ? (
            <View style={styles.track}>
              <View style={[styles.progress, { width: `${progress * 100}%` }]} />
            </View>
          ) : (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[
                styles.status,
                status === 'next' && { color: stageColor },
                status === 'past' && width < 117 && styles.compactStatus,
              ]}
            >
              {labels[status]}
            </Text>
          )}
        </View>
      </MotionPressable>
      <View style={styles.favorite}>
        <FavoriteBurst
          isFavorite={isFavorite}
          onToggleFavorite={onToggleFavorite}
          size={17}
          label={artist}
          unclipped
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 0 },
  past: { opacity: 0.62 },
  content: { flex: 1, paddingTop: 12, alignItems: 'flex-start' },
  artist: {
    ...typography.screenTitle,
    maxWidth: '100%',
    color: colors.text,
    textAlign: 'left',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  time: {
    ...appFont('medium'),
    marginTop: 4,
    fontSize: 11,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
    color: '#cec4ce',
  },
  competition: { marginTop: 2, fontSize: 10, lineHeight: 12, letterSpacing: 0.2 },
  footer: { position: 'absolute', bottom: 0, height: 44, right: 31, justifyContent: 'center' },
  status: {
    ...appFont('bold'),
    textTransform: 'uppercase',
    fontSize: 10,
    lineHeight: 13,
    color: '#d1c5d0',
    letterSpacing: 0.15,
    includeFontPadding: false,
  },
  compactStatus: { fontSize: 9.5, textTransform: 'none', letterSpacing: -0.15 },
  track: { height: 4, marginRight: 12, backgroundColor: '#693944' },
  progress: { height: '100%', backgroundColor: '#ff574e' },
  favorite: { position: 'absolute', bottom: 0, right: 0 },
});
