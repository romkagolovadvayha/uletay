import { colors } from './colors';

// The packing list, section selectors and sheet filters share one control size.
export const pillTab = {
  height: 36,
  minWidth: 52,
  gap: 7,
  radius: 20,
  paddingX: 15,
  paddingY: 10,
  fontSize: 11,
  lineHeight: 15,
  weight: 600,
  background: 'rgba(255,255,255,.07)',
  active: colors.primary,
  activeText: colors.primaryText,
  text: colors.text,
} as const;

export const dateTab = {
  gap: 6,
  radius: 16,
  minHeight: 72,
  paddingY: 8,
  daySize: 22,
  dayLineHeight: 26,
  maxRowWidth: 560,
} as const;
