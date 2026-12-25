import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';
import { appFont, typography } from '../theme/typography';
import { ArtistImage } from './ArtistImage';
import { FavoriteBurst } from './FavoriteBurst';
import { MotionPressable } from './MotionPressable';
import { eventCopy, type FestivalEventProps } from './festivalEvent';

export function FestivalEventCard(event: FestivalEventProps) {
  const { artist, subtitle, imageUrl, saved, status, home, onPress, onToggleFavorite } = event;
  const { time, live, state, countdown, accessible } = eventCopy(event);
  const highlighted = status === 'upcoming' && state !== 'Скоро';
  // Match the container breakpoints in festivalEvents.web.ts, including cards nested in profiles.
  const [size, setSize] = useState<'compact' | 'regular' | 'wide'>('regular');
  const compact = size === 'compact';
  const wide = size === 'wide';
  const nameSize = home ? 19 : compact ? 18 : wide ? 25 : 21;
  return (
    <LinearGradient
      colors={live ? ['#49232d', '#311b23'] : ['#332935', '#251b26']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      onLayout={({ nativeEvent: { layout } }) => {
        const next = layout.width <= 335 ? 'compact' : layout.width >= 570 ? 'wide' : 'regular';
        if (size !== next) setSize(next);
      }}
      style={[styles.row, status === 'past' && styles.past]}
    >
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={accessible}
        onPress={onPress}
        style={[styles.open, home && styles.home]}
      >
        <ArtistImage imageUrl={imageUrl} artist={artist} alt="" style={home ? styles.homeImage : styles.image} />
        <View style={styles.body}>
          <Text style={[styles.name, { fontSize: nameSize, lineHeight: nameSize * 1.07, letterSpacing: -nameSize * 0.015 }]}>
            {artist}
          </Text>
          <View style={styles.meta}>
            <Text style={[styles.time, { fontSize: compact ? 11 : wide ? 14 : 12 }]}>{time}</Text>
            {subtitle ? <Text style={[styles.place, { fontSize: compact ? 10.5 : wide ? 13 : 11 }]}>{subtitle}</Text> : null}
          </View>
          <View style={styles.statusRow}>
            <Text style={[styles.status, wide && styles.wideStatus, live && styles.live, highlighted && styles.highlight]}>{state}</Text>
            {live && (
              <View style={styles.track}>
                <View style={[styles.progress, { width: `${event.progress * 100}%` }]} />
              </View>
            )}
            {countdown ? <Text style={[styles.countdown, wide && styles.wideCountdown]}>{countdown}</Text> : null}
          </View>
          {event.conflict ? <Text style={styles.conflict}>{event.conflict}</Text> : null}
        </View>
      </MotionPressable>
      {onToggleFavorite && (
        <FavoriteBurst label={artist} isFavorite={saved} size={20} onToggleFavorite={onToggleFavorite} unclipped />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: 12 },
  past: { opacity: 0.63 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 10, paddingRight: 4 },
  home: { gap: 10, paddingVertical: 9, paddingLeft: 9 },
  image: { width: 60, height: 64, borderRadius: 7 },
  homeImage: { width: 52, height: 56, borderRadius: 7 },
  body: { flex: 1, minWidth: 0, gap: 4 },
  name: { ...typography.screenTitle, color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 9, rowGap: 2 },
  time: { ...appFont('semiBold'), lineHeight: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  place: { ...appFont('medium'), lineHeight: 16, color: '#cebfcc', fontVariant: ['tabular-nums'] },
  conflict: { ...appFont('semiBold'), fontSize: 12, lineHeight: 16, color: '#ffab88' },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', minHeight: 15 },
  status: { ...appFont('bold'), fontSize: 10, lineHeight: 14, textTransform: 'uppercase', letterSpacing: 0.45, color: '#cebfcc' },
  wideStatus: { fontSize: 11, letterSpacing: 0.495 },
  highlight: { color: colors.primary },
  live: { color: '#ff7970' },
  countdown: { ...appFont('medium'), fontSize: 11, lineHeight: 14, color: '#ecdce5', fontVariant: ['tabular-nums'] },
  wideCountdown: { fontSize: 12 },
  track: { flex: 1, height: 4, backgroundColor: '#764349' },
  progress: { height: '100%', backgroundColor: '#ff574e' },
});
