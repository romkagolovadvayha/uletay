import React, { useMemo, type ReactNode } from 'react';
import { useRoute } from '@react-navigation/native';
import { useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CHAT_BACK_EDGE, CHAT_BACK_SLOP, completesChatBack } from '../navigation/chatSwipe';

type Props = { children: ReactNode; enabled: boolean; onBack: () => void };

export function ChatBackGesture({ children, enabled, onBack }: Props) {
  // More > Chat already has native stack gestures. Only the full-screen tab needs one.
  const isTab = useRoute().name === 'ChatTab';
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
  const pan = useMemo(() => Gesture.Pan()
    .enabled(enabled && isTab)
    .hitSlop({ left: 0, width: CHAT_BACK_EDGE })
    .maxPointers(1)
    .activeOffsetX(CHAT_BACK_SLOP)
    .failOffsetY([-CHAT_BACK_SLOP, CHAT_BACK_SLOP])
    .onUpdate(event => {
      if (!reducedMotion) offset.set(Math.min(64, Math.max(0, event.translationX) * 0.55));
    })
    .onEnd((event, success) => {
      if (success && completesChatBack(event.translationX, event.translationY, event.velocityX, width)) {
        scheduleOnRN(onBack);
      }
    })
    .onFinalize(() => {
      offset.set(withTiming(0, { duration: 150 }));
    }), [enabled, isTab, offset, onBack, reducedMotion, width]);
  return <GestureDetector gesture={pan}>
    <Animated.View collapsable={false} style={[{ flex: 1 }, style]}>{children}</Animated.View>
  </GestureDetector>;
}
