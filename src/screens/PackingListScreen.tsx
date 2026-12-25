import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { ScreenHeader, ScreenHeaderButton } from '../components/ScreenHeader';
import { ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { packingListStore, type RemovedPackingItem } from '../storage/packingListStore';
import { PACKING_GROUPS, packingProgress, packingShareText, visiblePackingItems, type PackingGroup } from '../../shared/packing-list';
import { useAppData } from '../context/DataContext';
import { useIsTablet } from '../hooks/useIsTablet';
import { NativeButton, NativePills } from '../components/festival-native/native-controls';
import { FestivalCheckmark } from '../components/FestivalCheckmark';
import { PackingIcon } from '../components/PackingIcon';
import { PackingShare } from '../components/PackingShare';
import { MotionPressable } from '../components/MotionPressable';
import { LiquidDialog } from '../components/LiquidDialog';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { packingStyles as s } from '../theme/packing';
import { colors } from '../theme/colors';

export function PackingListScreen() {
  const { data } = useAppData(), state = useSyncExternalStore(packingListStore.subscribe, packingListStore.getSnapshot, packingListStore.getSnapshot);
  const insets = useSafeAreaInsets(), tablet = useIsTablet(), window = useWindowDimensions();
  const [bounds, setBounds] = useState(0), [remaining, setRemaining] = useState(false), [collapsed, setCollapsed] = useState<string[]>([]), [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false), [addOpen, setAddOpen] = useState(false), [resetOpen, setResetOpen] = useState(false), [shareOpen, setShareOpen] = useState(false), [shareRemaining, setShareRemaining] = useState(false);
  const [title, setTitle] = useState(''), [group, setGroup] = useState<PackingGroup>('important'), [error, setError] = useState('');
  const [removed, setRemoved] = useState<RemovedPackingItem | null>(null);
  useEffect(() => {
    if (!removed) return;
    const expiration = setTimeout(() => setRemoved(null), 8000);
    return () => clearTimeout(expiration);
  }, [removed]);
  const navInset = (tablet ? 0 : NATIVE_NAV_HEIGHT) + insets.bottom;
  const width = bounds || Math.min(940, window.width), columns = width >= 680 ? 2 : 1, cardWidth = (width - 32 - (columns === 2 ? 16 : 0)) / columns;
  const items = visiblePackingItems(state.data), progress = packingProgress(state.data);
  const add = () => { try { packingListStore.add(title, group); setTitle(''); setError(''); setAddOpen(false); setCollapsed(previous => previous.filter(id => id !== group)); } catch (failure) { setError((failure as Error).message); } };
  return <View nativeID="uletay-packing" style={s.screen}><ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: navInset + (removed ? 100 : 30) }}>
    <View style={[s.outer, { paddingTop: insets.top }]} onLayout={event => setBounds(event.nativeEvent.layout.width)}>
      <ScreenHeader back inset title="Собраться">
        <ScreenHeaderButton name="share" label="Поделиться списком"
          onPress={() => { setShareRemaining(remaining); setShareOpen(true); }} />
        <ScreenHeaderButton name={editing ? 'check' : 'more'}
          label={editing ? 'Готово' : 'Действия со списком'}
          onPress={() => editing ? setEditing(false) : setMenu(true)} />
      </ScreenHeader>
      <View style={s.trip}>
        <View style={s.tripTabs}>
          <NativePills inset={0} label="Поездка" selected={state.data.trip ?? 'camp'}
            items={[{ id: 'day', label: 'На день' }, { id: 'camp', label: 'С палаткой' }]}
            onSelect={id => packingListStore.setTrip(id === 'day' ? 'day' : 'camp')} />
        </View>
        <MotionPressable accessibilityRole="checkbox" accessibilityLabel="На машине"
          accessibilityState={{ checked: !!state.data.byCar }} aria-checked={!!state.data.byCar}
          onPress={() => packingListStore.setByCar(!state.data.byCar)} style={s.byCar}>
          <FestivalCheckmark checked={!!state.data.byCar} />
          <Text style={s.carLabel}>На машине</Text>
        </MotionPressable>
      </View>
      <View style={s.filters}><View style={s.filterTabs}><NativePills inset={0} label="Показать пункты" items={[{ id: 'all', label: 'Всё' }, { id: 'remaining', label: `Осталось ${progress.total - progress.done}` }]} selected={remaining ? 'remaining' : 'all'} onSelect={id => setRemaining(id === 'remaining')} /></View><View accessibilityRole="progressbar" accessibilityLabel="Сборы на фестиваль" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} accessibilityValue={{ min: 0, max: progress.total, now: progress.done }} style={s.miniProgress}><Text style={s.miniLabel}>Собрано</Text><Text style={s.count}>{progress.done}<Text style={s.miniLabel}> / {progress.total}</Text></Text><View style={s.track}><View style={[s.fill, { width: `${progress.total ? progress.done / progress.total * 100 : 0}%` }]} /></View></View></View>
      <View style={s.grid}>{PACKING_GROUPS.map(section => {
        const groupItems = items.filter(item => item.group === section.id), rows = groupItems.filter(item => !remaining || !state.data.checked.includes(item.id)), done = groupItems.filter(item => state.data.checked.includes(item.id)).length;
        if (!rows.length) return null;
        const closed = collapsed.includes(section.id);
        return <View key={section.id} style={[s.group, { width: cardWidth }]}><MotionPressable accessibilityRole="button" accessibilityLabel={`${section.title}: ${done} из ${groupItems.length}`} aria-expanded={!closed} accessibilityState={{ expanded: !closed }} onPress={() => setCollapsed(previous => closed ? previous.filter(id => id !== section.id) : [...previous, section.id])} style={s.groupHeader}><PackingIcon name={section.icon} size={24} /><Text style={s.groupTitle}>{section.title}</Text><Text style={s.groupCount}>{done}/{groupItems.length}</Text><Ionicons name={closed ? 'chevron-down' : 'chevron-up'} size={15} color={colors.textMuted} /></MotionPressable>
          {!closed ? <View style={s.sectionBody}>{rows.map(item => { const checked = state.data.checked.includes(item.id); return <View key={item.id} style={s.rowWrap}><MotionPressable accessibilityRole="checkbox" accessibilityLabel={item.title} aria-checked={checked} accessibilityState={{ checked }} onPress={() => packingListStore.check(item.id, !checked)} style={[s.row, s.rowFlex]}><PackingIcon name={item.icon} size={25} color={checked ? '#8f7685' : '#d9bccb'} /><Text style={[s.rowLabel, checked && s.doneLabel]}>{item.title}</Text><FestivalCheckmark checked={checked} /></MotionPressable>{editing ? <MotionPressable accessibilityRole="button" accessibilityLabel={`Убрать: ${item.title}`} onPress={() => setRemoved(packingListStore.remove(item.id))} style={s.remove}><Ionicons name="close" size={19} color={colors.textMuted} /></MotionPressable> : null}</View>; })}</View> : null}
        </View>;
      })}{remaining && progress.done === progress.total ? <View style={s.empty}><PackingIcon name="tent" size={50} /><Text style={f.sectionTitle}>Можно ехать!</Text></View> : null}</View>
      <NativeButton style={s.add} label="Добавить своё" icon="add" onPress={() => { setError(''); setAddOpen(true); }} />
      {state.error ? <View><Text accessibilityRole="alert" style={s.error}>{state.error}</Text><NativeButton label="Сохранить ещё раз" onPress={packingListStore.retry} /></View> : null}
    </View>
  </ScrollView>
    {removed ? <View style={[s.undo, { bottom: navInset + 12 }]}>
      <Text accessibilityLiveRegion="polite" style={s.undoTitle} numberOfLines={2}>Убрано «{removed.item.title}»</Text>
      <NativeButton label="Вернуть" onPress={() => {
        if (packingListStore.undoRemove(removed)) setRemoved(null);
      }}/>
    </View> : null}
    <LiquidDialog open={menu} onClose={() => setMenu(false)} title="Мой список" variant="sheet" actions={[{ label: 'Изменить список', onPress: () => { setMenu(false); setEditing(true); } }, ...(state.data.hidden.length ? [{ label: `Вернуть скрытые пункты (${state.data.hidden.length})`, onPress: () => { packingListStore.restore(); setMenu(false); } }] : []), { label: 'Снять отметки в этом списке', onPress: () => { setMenu(false); setResetOpen(true); } }]} />
    <LiquidDialog open={resetOpen} onClose={() => setResetOpen(false)} title="Снять отметки в этом списке?" description="Свои пункты и отметки скрытых вещей сохранятся." actions={[{ label: 'Отмена', onPress: () => setResetOpen(false) }, { label: 'Снять отметки', onPress: () => { packingListStore.reset(); setResetOpen(false); } }]} />
    <LiquidDialog open={addOpen} onClose={() => setAddOpen(false)} title="Добавить своё" variant="sheet" actions={[{ label: 'Добавить', tone: 'primary', disabled: !title.trim(), onPress: add }]}><View style={s.form}><TextInput accessibilityLabel="Название пункта" value={title} onChangeText={setTitle} maxLength={80} placeholder="Что ещё взять?" placeholderTextColor={colors.textMuted} underlineColorAndroid="transparent" style={s.input} returnKeyType="done" onSubmitEditing={add} /><NativePills label="Раздел списка" items={PACKING_GROUPS.map(item => ({ id: item.id, label: item.title }))} selected={group} onSelect={id => setGroup(id as PackingGroup)} />{error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}</View></LiquidDialog>
    <PackingShare open={shareOpen} onClose={() => setShareOpen(false)} text={packingShareText(state.data, data.festival.year, shareRemaining)} remaining={shareRemaining} onRemainingChange={setShareRemaining} />
  </View>;
}
