import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { goBackFromScreen } from '../navigation/screenBack';
import { festivalNative as f } from '../theme/native-festival';
import { NativeIconButton } from './festival-native/native-controls';
import type { ScreenHeaderButtonProps, ScreenHeaderProps } from './ScreenHeader.types';

const headerIcons = {
  back: 'arrow-back',
  share: 'share-outline',
  more: 'ellipsis-horizontal',
  check: 'checkmark',
} as const;

export function ScreenHeaderButton({ name, label, onPress, busy }: ScreenHeaderButtonProps) {
  return <NativeIconButton name={headerIcons[name]} label={label} disabled={busy} onPress={onPress} />;
}

export function ScreenHeader({
  title, titleId, back, onBack, inset, overlay, compact, children,
}: ScreenHeaderProps) {
  const { width, height } = useWindowDimensions();
  const small = compact || height <= 510;
  const narrow = width < 340 && !!children;
  return (
    <View style={[styles.root, inset && styles.inset, small && styles.compact]}>
      {back || onBack ? (
        <ScreenHeaderButton name="back" label="Назад" onPress={onBack ?? goBackFromScreen} />
      ) : null}
      {title ? (
        <Text
          accessibilityRole="header"
          nativeID={titleId}
          adjustsFontSizeToFit
          minimumFontScale={0.84}
          numberOfLines={2}
          style={[styles.title, (small || width < 360) && styles.smallTitle, narrow && styles.narrowTitle, overlay && styles.overlay]}
        >
          {title}
        </Text>
      ) : null}
      {children ? <View style={styles.tools}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row', width: '100%', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, minHeight: 68, gap: 10,
  },
  inset: { paddingHorizontal: 0 },
  compact: { minHeight: 52, paddingVertical: 4 },
  title: { ...f.display, flex: 1, minWidth: 0, fontSize: 32, lineHeight: 35, letterSpacing: -0.64 },
  smallTitle: { fontSize: 28, lineHeight: 31, letterSpacing: -0.56 },
  narrowTitle: { fontSize: 25, lineHeight: 28, letterSpacing: -0.5 },
  overlay: { textShadowColor: 'rgba(0,0,0,.85)', textShadowRadius: 8, textShadowOffset: {width: 0, height: 2} },
  tools: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto', gap: 8 },
});
