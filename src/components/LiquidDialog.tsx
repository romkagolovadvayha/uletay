import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import { MotionPressable } from './MotionPressable';
import type { LiquidDialogProps, LiquidSelectProps } from './LiquidDialog.types';
import { NativeSheet } from './NativeSheet';

export function LiquidDialog({
  open, onClose, onBack, title, description, children, actions = [], dismissible = true, variant = 'alert',
}: LiquidDialogProps) {
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const sheet = variant !== 'alert';
  const inline = sheet && actions.length === 2 && width / fontScale >= 320 &&
    actions.every(action => action.label.length <= 13);
  const actionButtons = actions.length ? (
    <View style={[styles.actions, inline && styles.inline]}>
      {actions.map(action => (
        <MotionPressable key={action.label} accessibilityRole="button"
          disabled={action.disabled} accessibilityState={{ disabled: Boolean(action.disabled) }} onPress={action.onPress}
          style={[styles.action, inline && styles.split, action.tone === 'primary' && styles.primary, action.disabled && styles.disabled]}>
          <Text style={[styles.actionLabel, sheet && styles.sheetActionLabel,
            action.tone === 'primary' && styles.primaryLabel, action.tone === 'destructive' && styles.destructive]}>
            {action.label}
          </Text>
        </MotionPressable>
      ))}
    </View>
  ) : null;

  if (sheet) {
    return (
      <NativeSheet open={open} title={title} onClose={onClose} onBack={onBack}>
        {description ? <Text style={[styles.description, styles.sheetDescription]}>{description}</Text> : null}
        {children}
        {actionButtons}
      </NativeSheet>
    );
  }
  return (
    <Modal visible={open} transparent statusBarTranslucent animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={() => { if (dismissible) onClose(); }}>
      <View style={[styles.backdrop, { paddingTop: insets.top + 16, paddingBottom: Math.max(16, insets.bottom) }]}>
        {dismissible && <Pressable accessibilityRole="button" accessibilityLabel="Закрыть окно" style={StyleSheet.absoluteFill} onPress={onClose} />}
        <View accessibilityViewIsModal style={[styles.panel, { maxHeight: height - insets.top - insets.bottom - 32 }]}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={styles.body} contentContainerStyle={styles.bodyContent}>
            {description ? <Text style={styles.description}>{description}</Text> : null}
            {children}
          </ScrollView>
          {actionButtons}
        </View>
      </View>
    </Modal>
  );
}

export function LiquidSelect({ open, onClose, title, value, options, onChange }: LiquidSelectProps) {
  return <LiquidDialog open={open} onClose={onClose} title={title} variant="popover">
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.options}>
      {options.map(option => <MotionPressable key={option.id} accessibilityRole="radio" accessibilityState={{ checked: option.id === value }}
        onPress={() => { onChange(option.id); onClose(); }} style={[styles.option, option.id === value && styles.optionSelected]}>
        <Text style={styles.optionLabel}>{option.label}</Text>
        {option.id === value ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
      </MotionPressable>)}
    </View>
  </LiquidDialog>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.56)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  panel: { width: '100%', maxWidth: 360, backgroundColor: 'rgba(38,38,42,0.98)', borderRadius: 30, borderCurve: 'continuous', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 12 },
  title: { ...appFont('semiBold'), fontSize: 20, lineHeight: 26, color: colors.text, textAlign: 'center', flex: 1 },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { paddingBottom: 8, gap: 12 },
  description: { ...appFont('regular'), fontSize: 15, lineHeight: 21, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 8 },
  sheetDescription: { textAlign: 'left', paddingHorizontal: 0 },
  inline: { flexDirection: 'row' },
  split: { flex: 1, paddingHorizontal: 8 },
  sheetActionLabel: { fontSize: 14, lineHeight: 20 },
  actions: { gap: 8 },
  action: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.09)', paddingHorizontal: 16, paddingVertical: 12 },
  actionLabel: { ...appFont('semiBold'), fontSize: 17, lineHeight: 22, color: colors.text, textAlign: 'center' },
  primary: { backgroundColor: colors.primary },
  primaryLabel: { color: colors.primaryText },
  destructive: { color: colors.live },
  disabled: { opacity: 0.45 },
  options: { gap: 4, padding: 2 },
  option: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionSelected: { backgroundColor: 'rgba(255,255,255,0.08)' },
  optionLabel: { ...appFont('medium'), fontSize: 17, lineHeight: 23, color: colors.text, flex: 1 },
});
