import React, { useState } from 'react';
import { Share, Text } from 'react-native';
import { LiquidDialog } from './LiquidDialog';
import { NativePills } from './festival-native/native-controls';
import { festivalNative as f } from '../theme/native-festival';
export type PackingShareProps = { open: boolean; onClose: () => void; text: string; remaining: boolean; onRemainingChange: (value: boolean) => void };
export function PackingShare({ open, onClose, text, remaining, onRemainingChange }: PackingShareProps) {
  const [error, setError] = useState('');
  return <LiquidDialog open={open} onClose={onClose} title="Поделиться списком" variant="sheet" actions={[{ label: 'Поделиться', tone: 'primary', onPress: () => { setError(''); void Share.share({ title: 'Собраться на Улетай', message: text }).catch(() => setError('Не удалось поделиться списком. Попробуйте ещё раз.')); } }]}>
    <NativePills label="Что отправить" selected={remaining ? 'remaining' : 'all'} onSelect={id => onRemainingChange(id === 'remaining')} items={[{ id: 'all', label: 'Весь список' }, { id: 'remaining', label: 'Осталось' }]} />
    <Text selectable style={f.body}>{text}</Text>{error ? <Text accessibilityRole="alert" style={f.muted}>{error}</Text> : null}
  </LiquidDialog>;
}
