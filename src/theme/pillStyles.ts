import { StyleSheet } from 'react-native';
import { pillTab } from './pillTab';
import { appFont } from './typography';

export const pillStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: pillTab.gap },
  tab: {
    minHeight: pillTab.height,
    minWidth: pillTab.minWidth,
    borderWidth: 0,
    borderRadius: pillTab.radius,
    paddingHorizontal: pillTab.paddingX,
    paddingVertical: pillTab.paddingY,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: pillTab.background,
  },
  selected: { backgroundColor: pillTab.active },
  label: {
    ...appFont('semiBold'),
    color: pillTab.text,
    fontSize: pillTab.fontSize,
    lineHeight: pillTab.lineHeight,
    includeFontPadding: false,
    textAlign: 'center',
  },
  selectedLabel: { color: pillTab.activeText },
});
