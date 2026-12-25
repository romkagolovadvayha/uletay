import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNativeGlassTarget } from '../context/NativeGlassContext';

export const sheetMaterial = {
  containerColor: 'transparent',
  scrimColor: 'rgba(8,2,7,.36)',
};

export function SheetBackground() {
  const target = useNativeGlassTarget();
  const canBlur = Platform.OS === 'android' && Number(Platform.Version) >= 31 && !!target;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {canBlur ? (
        <BlurView
          blurTarget={target}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={75}
          tint="default"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, canBlur ? styles.tint : styles.fallback]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tint: { backgroundColor: 'rgba(30,17,29,.72)' },
  fallback: { backgroundColor: 'rgba(39,26,37,.96)' },
});
