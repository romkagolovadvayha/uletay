import { BottomSheet, RNHostView } from '@expo/ui';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { festivalNative as f } from '../theme/native-festival';
import { MotionPressable } from './MotionPressable';
import { SheetBackground, sheetMaterial } from './sheetMaterial';

type Props = {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onBack?: () => void;
  onHeightChange?: (height: number) => void;
  maxHeight?: number;
};

export function NativeSheet({ open, title, children, onClose, onBack, onHeightChange, maxHeight }: Props) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const compact = height <= 510;
  const narrow = width < 360 || compact;
  return (
    <BottomSheet
      isPresented={open}
      onDismiss={onClose}
      contentPadding={0}
      showDragIndicator={false}
      {...sheetMaterial}
    >
      <RNHostView matchContents={{ vertical: true }}>
        <View
          accessibilityViewIsModal
          onLayout={onHeightChange ? event => onHeightChange(event.nativeEvent.layout.height) : undefined}
          style={[styles.surface, {
            maxHeight: Math.min(maxHeight ?? height, height - insets.top - (compact ? 24 : 48)),
            paddingBottom: Math.max(compact ? 10 : 20, insets.bottom),
            paddingHorizontal: narrow ? 16 : 18,
          }]}
        >
          <SheetBackground />
          <View style={styles.handle} />
          <View style={[styles.header, compact && styles.compact]}>
            {onBack ? (
              <MotionPressable accessibilityLabel="Назад" accessibilityRole="button" onPress={onBack} style={styles.icon}>
                <Ionicons name="arrow-back" size={22} color={colors.text} />
              </MotionPressable>
            ) : null}
            <Text accessibilityRole="header" style={[styles.title, narrow && styles.smallTitle]}>{title}</Text>
            <MotionPressable accessibilityLabel="Закрыть окно" accessibilityRole="button" onPress={onClose} style={styles.icon}>
              <Ionicons name="close" size={22} color={colors.text} />
            </MotionPressable>
          </View>
          <ScrollView
            key={title}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            bounces={false}
            style={styles.body}
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        </View>
      </RNHostView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous', overflow: 'hidden',
  },
  handle: {
    position: 'absolute', top: 10, alignSelf: 'center', width: 36, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,.38)',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 24, paddingBottom: 12 },
  compact: { paddingTop: 16, paddingBottom: 6 },
  title: { ...f.display, flex: 1, minWidth: 0, fontSize: 30, lineHeight: 33, letterSpacing: -0.6 },
  smallTitle: { fontSize: 26, lineHeight: 29, letterSpacing: -0.52 },
  icon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.1)',
    alignItems: 'center', justifyContent: 'center',
  },
  body: { flexGrow: 0, flexShrink: 1 },
  content: { paddingTop: 4, gap: 16 },
});
