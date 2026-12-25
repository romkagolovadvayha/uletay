import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';

export const LIVE_LINE_HEIGHT = 34;

export function ScheduleNowLine({ clock, live = false }: { clock: string; live?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.line, live && styles.liveLine]}>
      {live && <View style={styles.rule} />}
      <Text
        style={[styles.time, live && styles.liveTime]}
        accessibilityLabel={`Сейчас ${clock} по времени Удмуртии${live ? ', идут выступления' : ''}`}
      >
        {live ? `${clock} · LIVE` : clock}
      </Text>
      <View style={[styles.rule, !live && styles.glow]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 12,
  },
  liveLine: { height: LIVE_LINE_HEIGHT, gap: 9 },
  time: {
    width: 44,
    color: colors.live,
    fontSize: 12,
    lineHeight: 12,
    ...appFont('extraBold'),
    letterSpacing: 0.1,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  liveTime: {
    ...appFont('bold'),
    width: 'auto',
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.3,
  },
  rule: { flex: 1, height: 2, backgroundColor: colors.live },
  glow: { boxShadow: `0 0 10px ${colors.live}` },
});
