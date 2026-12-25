import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { dateTab } from '../theme/pillTab';
import { appFont } from '../theme/typography';
import { pillStyles } from '../theme/pillStyles';
import { MotionPressable } from './MotionPressable';

export type FilterTab<T extends string = string> = {
  id: T;
  label: string;
  caption?: string;
  detail?: string;
  accessibilityLabel?: string;
};

export type FilterTabsProps<T extends string = string> = {
  items: FilterTab<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  layout?: 'row' | 'dates';
  role?: 'tablist' | 'radiogroup';
  inset?: number;
  surface?: boolean;
};

export function FilterTabs<T extends string>({
  items, value, onChange, label, layout = 'row', role = 'tablist', inset = 0, surface = false,
}: FilterTabsProps<T>) {
  const scroll = useRef<ScrollView>(null);
  const positions = useRef(new Map<T, { x: number; width: number }>());
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const revealSelected = useCallback(() => {
    const selected = positions.current.get(value);
    if (!selected || !width) return;
    scroll.current?.scrollTo({
      x: Math.max(0, selected.x - (width - selected.width) / 2),
      animated: !reduceMotion,
    });
  }, [value, width, reduceMotion]);

  useEffect(revealSelected, [revealSelected]);

  const dates = layout === 'dates';
  const track = (
    <View accessibilityRole={role} accessibilityLabel={label}
      style={[pillStyles.row, styles.track, dates && styles.dates, { paddingHorizontal: inset }]}>
      {items.map(item => {
        const active = value === item.id;
        const text = [item.label, item.caption, item.detail].filter(Boolean).join(' ');
        const labelStyle = [pillStyles.label, active && pillStyles.selectedLabel];
        return (
          <MotionPressable key={item.id} accessibilityRole={role === 'radiogroup' ? 'radio' : 'tab'}
            accessibilityState={role === 'radiogroup' ? { checked: active } : { selected: active }}
            accessibilityLabel={item.accessibilityLabel ?? text}
            hitSlop={{ top: 4, bottom: 4 }}
            onLayout={dates ? undefined : event => {
              positions.current.set(item.id, event.nativeEvent.layout);
              if (active) revealSelected();
            }}
            onPress={() => onChange(item.id)}
            style={[pillStyles.tab, dates && styles.date, surface && !active && styles.mapSurface, active && pillStyles.selected]}>
            {dates ? (
              <>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[labelStyle, styles.day]}>{item.label}</Text>
                {item.caption && <Text numberOfLines={1} adjustsFontSizeToFit style={labelStyle}>{item.caption}</Text>}
                {item.detail && (
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[labelStyle, styles.weekday, !active && styles.muted]}>
                    {item.detail}
                  </Text>
                )}
              </>
            ) : <Text numberOfLines={1} style={labelStyle}>{text}</Text>}
          </MotionPressable>
        );
      })}
    </View>
  );

  if (dates) return track;
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" style={styles.scroll}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {track}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  track: { paddingVertical: 4 },
  dates: { width: '100%', maxWidth: dateTab.maxRowWidth, gap: dateTab.gap },
  date: {
    flex: 1, minWidth: 0, minHeight: dateTab.minHeight, borderRadius: dateTab.radius,
    paddingHorizontal: 2, paddingVertical: dateTab.paddingY,
  },
  day: {
    ...appFont('bold'), fontVariant: ['tabular-nums'],
    fontSize: dateTab.daySize, lineHeight: dateTab.dayLineHeight,
  },
  weekday: { letterSpacing: 0.4 },
  muted: { opacity: 0.72 },
  mapSurface: { backgroundColor: 'rgba(28,18,26,.74)' },
});
