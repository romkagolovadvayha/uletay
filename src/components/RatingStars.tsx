import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MotionPressable } from './MotionPressable';
import { colors } from '../theme/colors';

export function RatingStars({ value, onChange, small = false, disabled = false, celebrateOnMount = false }: { value: number; onChange?: (stars: number) => void; small?: boolean; disabled?: boolean; celebrateOnMount?: boolean }) {
  const reduced = useReducedMotion(), [burst, setBurst] = useState<{ id: number; star: number } | null>(celebrateOnMount && !reduced && value ? { id: 1, star: value } : null);
  useEffect(() => { if (!burst) return; const timer = setTimeout(() => setBurst(null), 900); return () => clearTimeout(timer); }, [burst]);
  return <View accessibilityLabel={onChange ? 'Ваша оценка' : `${value} из 5 звёзд`} accessible={!onChange} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', alignSelf: 'center' }}>
    {[1, 2, 3, 4, 5].map(star => {
      const icon = <Ionicons name={star <= value ? 'star' : 'star-outline'} size={small ? 14 : 32} color={star <= value ? colors.primary : '#9a828f'} />;
      return onChange ? <MotionPressable key={star} accessibilityRole="button" accessibilityLabel={`Оценить на ${star} из 5`} accessibilityState={{ selected: value === star, disabled }} disabled={disabled} onPress={() => { if (!reduced) setBurst(previous => ({ id: (previous?.id || 0) + 1, star })); void Haptics.selectionAsync().catch(() => {}); onChange(star); }} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        {icon}{burst?.star === star && !reduced ? <View key={burst.id} pointerEvents="none" style={{ position: 'absolute', top: 18, left: 18 }}>{Array.from({ length: 7 }, (_, index) => <Animated.View key={index} style={{ position: 'absolute', animationName: { from: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.6 }] }, to: { opacity: 0, transform: [{ translateX: (index - 3) * 12 }, { translateY: -30 - Math.sin(index / 6 * Math.PI) * 30 }, { scale: 1.1 }, { rotate: `${(index - 3) * 20}deg` }] } }, animationDuration: 700, animationDelay: index * 20, animationFillMode: 'both', animationTimingFunction: 'ease-out' }}><Ionicons name={index % 2 ? 'star' : 'sparkles'} size={12} color={colors.primary} /></Animated.View>)}</View> : null}
      </MotionPressable> : <View key={star} style={{ paddingHorizontal: small ? 1 : 4 }}>{icon}</View>;
    })}
  </View>;
}
