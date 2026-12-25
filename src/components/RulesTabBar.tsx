import { webLabel } from '../theme/ios';
import { Ionicons } from '@expo/vector-icons';
import React, { useId, useMemo, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import { LiquidSelect } from './LiquidDialog';
import { MotionPressable } from './MotionPressable';
import { colors } from '../theme/colors';
import { pillTab } from '../theme/pillTab';
import { pillStyles } from '../theme/pillStyles';
import { spacing } from '../theme/spacing';

type Tab = {
  id: string;
  label: string;
};

type Props = {
  tabs: Tab[];
  selectedId: string;
  onSelect: (id: string) => void;
};

export function RulesTabBar({ tabs, selectedId, onSelect }: Props) {
  const moreId = useId();
  const [availableWidth, setAvailableWidth] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleCount = useMemo(() => {
    if (availableWidth <= 0) return Math.min(2, tabs.length);

    const estimatedWidths = tabs.map((tab) =>
      Math.max(78, tab.label.toUpperCase().length * 7.6 + 38),
    );
    const allTabsWidth =
      estimatedWidths.reduce((total, width) => total + width, 0) +
      Math.max(0, tabs.length - 1) * pillTab.gap;

    if (allTabsWidth <= availableWidth) return tabs.length;

    const moreButtonWidth = 86;
    let occupiedWidth = moreButtonWidth;
    let count = 0;

    for (const tabWidth of estimatedWidths) {
      const requiredWidth = pillTab.gap + tabWidth;
      if (occupiedWidth + requiredWidth > availableWidth) break;
      occupiedWidth += requiredWidth;
      count += 1;
    }

    return Math.max(1, count);
  }, [availableWidth, tabs]);

  const visibleTabs = tabs.slice(0, visibleCount);
  const overflowTabs = tabs.slice(visibleCount);
  const selectedInOverflow = overflowTabs.some((tab) => tab.id === selectedId);

  const handleLayout = (event: LayoutChangeEvent) => {
    setAvailableWidth(event.nativeEvent.layout.width);
    setMoreOpen(false);
  };

  const selectTab = (id: string) => {
    setMoreOpen(false);
    onSelect(id);
  };

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <View style={styles.row}>
        {visibleTabs.map((tab) => {
          const isActive = tab.id === selectedId;
          return (
            <MotionPressable
              key={tab.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              aria-pressed={isActive}
              onPress={() => selectTab(tab.id)}
              style={[styles.pill, isActive && styles.pillActive]}
            >
              <Text numberOfLines={1} style={[styles.label, isActive && styles.labelActive]}>
                {webLabel(tab.label)}
              </Text>
            </MotionPressable>
          );
        })}

        {overflowTabs.length > 0 ? (
          <MotionPressable
            nativeID={moreId}
            accessibilityRole="button"
            accessibilityLabel="Ещё разделы"
            accessibilityState={{ expanded: moreOpen, selected: selectedInOverflow }}
            aria-expanded={moreOpen}
            aria-haspopup={Platform.OS === 'web' ? 'dialog' : 'menu'}
            aria-controls={`${moreId}-menu`}
            aria-pressed={selectedInOverflow}
            onPress={() => setMoreOpen((open) => !open)}
            style={[styles.pill, styles.moreButton, selectedInOverflow && styles.pillActive]}
          >
            <Text style={[styles.label, selectedInOverflow && styles.labelActive]}>{webLabel('Ещё')}</Text>
            <Ionicons
              name={moreOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={selectedInOverflow ? colors.primaryText : colors.text}
            />
          </MotionPressable>
        ) : null}
      </View>

      <LiquidSelect open={moreOpen} onClose={() => setMoreOpen(false)} title="Разделы правил"
        anchorId={moreId} id={`${moreId}-menu`} value={selectedId} options={overflowTabs} onChange={selectTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    paddingBottom: spacing.md,
    zIndex: 20,
  },
  row: { ...pillStyles.row, alignItems: 'center' },
  pill: { ...pillStyles.tab, flexShrink: 1 },
  pillActive: pillStyles.selected,
  moreButton: { flexDirection: 'row', flexShrink: 0, gap: spacing.xs },
  label: pillStyles.label,
  labelActive: pillStyles.selectedLabel,
});
