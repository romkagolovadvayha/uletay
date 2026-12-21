import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { NativeIconButton, NativeButton, NativePills } from '../components/festival-native/native-controls';
import { AppFeedbackDialog } from '../components/AppFeedbackDialog';
import { FavoriteNotificationsCard } from '../components/FavoriteNotificationsCard';
import { LiquidDialog } from '../components/LiquidDialog';
import { useAppUpdate } from '../context/AppUpdateContext';
import { useDemoMode } from '../context/DemoModeContext';
import { useAppData } from '../context/DataContext';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { markReviewHandled } from '../utils/appReview.native';
import { getInstalledVersion, getStoreLabel, openStorePage } from '../utils/appStore.native';
import { clearOfflineAppCache } from '../utils/clearOfflineAppCache';
import { openExternalUrl } from '../utils/openExternalUrl';
import { PRIVACY_POLICY_URL } from '../constants/legal';
import type { MoreStackParamList } from '../navigation/types';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { appFont } from '../theme/typography';

export function SettingsScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Settings'>) {
  const { mode, ready, setMode, demoDescription } = useDemoMode(), { refreshData } = useAppData(), notifications = useNotificationSettings(), insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<'notifications' | 'time' | null>(null);
  const [reset, setReset] = useState(false), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [widgetHelp, setWidgetHelp] = useState(false);
  const { checkForUpdates, checking } = useAppUpdate();
  const [updateNotice, setUpdateNotice] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const checkVersion = async () => {
    setUpdateNotice('');
    const result = await checkForUpdates().catch(() => 'error');
    if (result === 'current') setUpdateNotice('Установлена последняя версия.');
    if (result === 'error') setUpdateNotice('Не удалось проверить обновления. Попробуй ещё раз.');
  };
  const openReviews = async () => {
    setFeedbackNotice('');
    await markReviewHandled();
    if (!await openStorePage(true).catch(() => false)) {
      setFeedbackNotice(`Не удалось открыть ${getStoreLabel()}. Попробуй ещё раз.`);
    }
  };
  const notificationStatus = !notifications.ready ? 'проверяем…' : notifications.permission === 'denied' ? 'нужно разрешение' : notifications.permission === 'unsupported' ? 'недоступны' : notifications.enabled ? 'включены' : 'выключены';
  const clear = async () => {
    if (busy) return;
    setBusy(true); setNotice('');
    try { await clearOfflineAppCache({ reload: false }); await refreshData(true); setNotice('Данные обновлены. Избранное сохранено.'); setReset(false); }
    catch { setNotice('Не удалось обновить данные. Попробуй ещё раз.'); }
    finally { setBusy(false); }
  };
  return <SafeAreaView edges={['top']} style={f.screen}>
    <View style={f.header}><NativeIconButton name="arrow-back" label="Назад" onPress={() => navigation.goBack()}/><Text accessibilityRole="header" style={[f.display, { flex: 1 }]}>Настройки</Text></View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[f.content, styles.content, { paddingBottom: NATIVE_NAV_HEIGHT + insets.bottom + 28 }]}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Приложение · версия {getInstalledVersion()}</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton icon="cloud-download-outline" label={checking ? 'Проверяем обновления…' : 'Проверить обновления'} onPress={() => void checkVersion()} busy={checking} style={styles.row}/>
          {updateNotice ? <Text accessibilityLiveRegion="polite" style={[f.muted, styles.note, styles.updateNotice]}>{updateNotice}</Text> : null}
          <View style={styles.separator}/>
          <NativeButton icon="notifications-outline" label={'Уведомления · ' + notificationStatus} onPress={() => setPanel('notifications')} style={styles.row}/>
          <View style={styles.separator}/>
          <NativeButton icon="time-outline" label={'Режим времени · ' + (mode === 'demo' ? 'демо' : 'текущий')} onPress={() => setPanel('time')} style={styles.row}/>
          {Platform.OS === 'ios' ? <><View style={styles.separator}/><NativeButton label="Добавить виджет" icon="grid-outline" onPress={() => setWidgetHelp(true)} style={styles.row}/></> : null}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Обратная связь</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton icon="star-outline" label={`Оценить в ${getStoreLabel()}`} onPress={() => void openReviews()} style={styles.row}/>
          <View style={styles.separator}/>
          <NativeButton icon="chatbubble-ellipses-outline" label="Написать команде" onPress={() => { setFeedbackNotice(''); setShowFeedback(true); }} style={styles.row}/>
        </View>
        {feedbackNotice ? <Text accessibilityLiveRegion="polite" style={[f.muted, styles.note]}>{feedbackNotice}</Text> : null}
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Данные</Text>
        <View style={[f.glass, styles.group]}><NativeButton label="Обновить данные" icon="refresh-outline" busy={busy} onPress={() => setReset(true)} style={styles.row}/></View>
        <Text style={[f.muted, styles.note]}>Артисты и расписание. Избранное сохранится.</Text>
        {notice ? <Text accessibilityRole="alert" style={[f.muted, styles.note]}>{notice}</Text> : null}
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Информация</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton label="Правила фестиваля" icon="document-text-outline" onPress={() => navigation.navigate('FestivalRules')} style={styles.row}/>
          <View style={styles.separator}/>
          <NativeButton label="Конфиденциальность" icon="shield-checkmark-outline" onPress={() => void openExternalUrl(PRIVACY_POLICY_URL)} style={styles.row}/>
        </View>
      </View>
    </ScrollView>
    <AppFeedbackDialog open={showFeedback} onClose={() => setShowFeedback(false)} onSent={() => {
      setShowFeedback(false);
      setFeedbackNotice('Спасибо! Сообщение отправлено команде.');
    }}/>
    <LiquidDialog variant="sheet" open={panel !== null} onClose={() => setPanel(null)} title={panel === 'notifications' ? 'Уведомления' : 'Режим времени'}>
      {panel === 'notifications' ? <FavoriteNotificationsCard/> : <View style={{ gap: 16 }}>
        <Text style={f.body}>Выберите текущее время или посмотрите, как приложение работает во время фестиваля.</Text>
        <NativePills label="Режим времени" items={[{ id: 'real', label: 'Текущее время' }, { id: 'demo', label: 'Демо фестиваля' }]} selected={mode} onSelect={value => { if (ready) void setMode(value === 'demo' ? 'demo' : 'real'); }}/>
        <Text style={f.muted}>{mode === 'demo' ? demoDescription : 'Используются дата и время вашего устройства.'}</Text>
      </View>}
    </LiquidDialog>
    <LiquidDialog variant="sheet" open={widgetHelp} onClose={() => setWidgetHelp(false)} title="Виджет Улетая"><Text style={f.body}>Зажми пустое место на главном экране iPhone. Нажми «Изменить» → «Добавить виджет», найди «Улетай» и выбери размер.</Text><Text style={f.muted}>До фестиваля — таймер и погода в Лагуново. Во время — текущие и ближайшие выступления. Погода обновляется по расписанию iOS. Демо-режим приложения не меняет реальные данные виджета.</Text></LiquidDialog>
    <LiquidDialog open={reset} onClose={() => { if (!busy) setReset(false); }} title="Обновить данные?" description="Кэш артистов и расписания загрузится заново. Избранное и настройки уведомлений сохранятся." actions={[{ label: 'Отмена', disabled: busy, onPress: () => setReset(false) }, { label: busy ? 'Обновляем…' : 'Обновить', disabled: busy, tone: 'primary', onPress: () => void clear() }]}/>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 22, paddingTop: 8 },
  section: { gap: 8 },
  caption: { ...appFont('semiBold'), color: '#bfb2bc', fontSize: 12, lineHeight: 18, letterSpacing: .8, textTransform: 'uppercase', paddingHorizontal: 14 },
  group: { overflow: 'hidden' },
  row: { minHeight: 54, justifyContent: 'flex-start', paddingHorizontal: 16, backgroundColor: 'transparent', borderRadius: 0 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,.07)', marginLeft: 44 },
  note: { paddingHorizontal: 14 },
  updateNotice: { paddingLeft: 44, paddingBottom: 12 },
});
