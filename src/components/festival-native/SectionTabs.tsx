import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { pillStyles } from '../../theme/pillStyles';
import { pillTab } from '../../theme/pillTab';
import { MotionPressable } from '../MotionPressable';

type Props<Id extends string> = {
  label: string;
  items: readonly { id: Id; label: string }[];
  value: Id;
  onChange: (value: Id) => void;
  scrollable?: boolean;
};

export function SectionTabs<Id extends string>({ label, items, value, onChange, scrollable }: Props<Id>) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = !scrollable && width / fontScale < 380;
  const scroll = useRef<ScrollView>(null);
  const positions = useRef(new Map<Id, { x: number; width: number }>());
  const viewport = useRef(0);
  const ensureVisible = useCallback((selected: Id) => {
    const tab = positions.current.get(selected);
    if (!tab || !viewport.current) return;
    const x = Math.max(0, 14 + tab.x - (viewport.current - tab.width) / 2);
    scroll.current?.scrollTo({ x, animated: false });
  }, []);
  useEffect(() => ensureVisible(value), [value, ensureVisible]);
  const buttons = items.map((tab) => (
    <MotionPressable
      key={tab.id}
      accessibilityRole="tab"
      onLayout={(event) => {
        positions.current.set(tab.id, event.nativeEvent.layout);
        if (tab.id === value) ensureVisible(value);
      }}
      accessibilityState={{ selected: tab.id === value }}
      onPress={() => onChange(tab.id)}
      style={[
        pillStyles.tab,
        !scrollable && !narrow && styles.programTab,
        tab.id === value && pillStyles.selected,
      ]}
    >
      <Text numberOfLines={1} style={[pillStyles.label, tab.id === value && pillStyles.selectedLabel]}>
        {tab.label}
      </Text>
    </MotionPressable>
  ));

  if (narrow) {
    const split = Math.ceil(buttons.length / 2);
    return (
      <View accessibilityRole="tablist" accessibilityLabel={label} style={[styles.tabContent, styles.twoRows]}>
        <View style={pillStyles.row}>{buttons.slice(0, split)}</View>
        <View style={pillStyles.row}>{buttons.slice(split)}</View>
      </View>
    );
  }
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.tabScroll}
      contentContainerStyle={styles.tabContent}
      onLayout={(event) => {
        viewport.current = event.nativeEvent.layout.width;
        ensureVisible(value);
      }}
    >
      <View accessibilityRole="tablist" accessibilityLabel={label} style={pillStyles.row}>
        {buttons}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabScroll: { flexGrow: 0, flexShrink: 1 },
  tabContent: { paddingHorizontal: 14, paddingBottom: 12 },
  twoRows: { gap: pillTab.gap },
  programTab: { paddingHorizontal: 7 },
});
