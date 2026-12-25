import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import { ios } from '../../theme/ios';
import { spacing } from '../../theme/spacing';
import { DeferredIonicons } from '../DeferredIonicons';
import { MotionPressable } from '../MotionPressable';

type Props = {
  onLocate: () => void;
  followUser: boolean;
};

export function MapFabGroup({ onLocate, followUser }: Props) {
  return (
    <View style={styles.col} pointerEvents="box-none">
      <MotionPressable accessibilityRole="button" accessibilityLabel="Моё местоположение"
        accessibilityState={{ selected: followUser }} onPress={onLocate} style={styles.fab}>
        <DeferredIonicons name="locate" size={24} color={followUser ? colors.primary : colors.text} />
      </MotionPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { position: 'absolute', right: spacing.md, bottom: spacing.md, gap: spacing.sm, zIndex: 25 },
  fab: {
    ...ios.glass, backgroundColor: colors.surfaceGlass, borderWidth: 0,
    width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
  },
});
