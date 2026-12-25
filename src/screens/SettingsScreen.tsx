import React, { useState } from 'react';
import { ScreenHeader } from '../components/ScreenHeader';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { NativeButton, NativePills } from '../components/festival-native/native-controls';
import { AppFeedbackDialog } from '../components/AppFeedbackDialog';
import { FavoriteNotificationsCard } from '../components/FavoriteNotificationsCard';
import { LiquidDialog } from '../components/LiquidDialog';
import { useAppUpdate } from '../context/AppUpdateContext';
import { useDemoMode } from '../context/DemoModeContext';
import { OfflinePanel } from '../components/OfflineNotice';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { markReviewHandled } from '../utils/appReview.native';
import { getInstalledVersion, getStoreLabel, openStorePage } from '../utils/appStore.native';
import { openExternalUrl } from '../utils/openExternalUrl';
import { MapCredits } from '../components/map/MapCredits';
import { PRIVACY_POLICY_URL } from '../constants/legal';
import type { MoreStackParamList } from '../navigation/types';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { appFont } from '../theme/typography';

export function SettingsScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Settings'>) {
  const { mode, ready, setMode, demoDescription } = useDemoMode(), notifications = useNotificationSettings(), insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<'notifications' | 'time' | 'credits' | null>(null);
  const [widgetHelp, setWidgetHelp] = useState(false);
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
  return <SafeAreaView edges={['top']} style={f.screen}>
    <ScreenHeader back title="Настройки" />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[f.content, styles.content, { paddingBottom: NATIVE_NAV_HEIGHT + insets.bottom + 28 }]}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Приложение · версия {getInstalledVersion()}</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton icon="cloud-download-outline" label={checking ? 'Проверяем обновления…' : 'Проверить обновления'} onPress={() => void checkVersion()} busy={checking} style={styles.row} labelStyle={styles.rowLabel}/>
          {updateNotice ? <Text accessibilityLiveRegion="polite" style={[f.muted, styles.note, styles.updateNotice]}>{updateNotice}</Text> : null}
          <View style={styles.separator}/>
          <NativeButton icon="notifications-outline" label={'Уведомления · ' + notificationStatus} onPress={() => setPanel('notifications')} style={styles.row} labelStyle={styles.rowLabel}/>
          <View style={styles.separator}/>
          <NativeButton icon="time-outline" label={'Режим времени · ' + (mode === 'demo' ? 'демо' : 'текущий')} onPress={() => setPanel('time')} style={styles.row} labelStyle={styles.rowLabel}/>
          {Platform.OS === 'ios' ? <><View style={styles.separator}/><NativeButton label="Добавить виджет" icon="grid-outline" onPress={() => setWidgetHelp(true)} style={styles.row} labelStyle={styles.rowLabel}/></> : null}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Без интернета</Text>
        <OfflinePanel/>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Обратная связь</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton icon="star-outline" label={`Оценить в ${getStoreLabel()}`} onPress={() => void openReviews()} style={styles.row} labelStyle={styles.rowLabel}/>
          <View style={styles.separator}/>
          <NativeButton icon="chatbubble-ellipses-outline" label="Написать команде" onPress={() => { setFeedbackNotice(''); setShowFeedback(true); }} style={styles.row} labelStyle={styles.rowLabel}/>
        </View>
        {feedbackNotice ? <Text accessibilityLiveRegion="polite" style={[f.muted, styles.note]}>{feedbackNotice}</Text> : null}
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.caption}>Информация</Text>
        <View style={[f.glass, styles.group]}>
          <NativeButton label="Правила фестиваля" icon="document-text-outline" onPress={() => navigation.navigate('FestivalRules')} style={styles.row} labelStyle={styles.rowLabel}/>
          <View style={styles.separator}/>
          <NativeButton label="Конфиденциальность" icon="shield-checkmark-outline" onPress={() => void openExternalUrl(PRIVACY_POLICY_URL)} style={styles.row} labelStyle={styles.rowLabel}/>
          <View style={styles.separator}/>
          <NativeButton label="Источники карты" icon="map-outline" onPress={() => setPanel('credits')} style={styles.row} labelStyle={styles.rowLabel}/>
        </View>
      </View>
    </ScrollView>
    <AppFeedbackDialog open={showFeedback} onClose={() => setShowFeedback(false)} onSent={() => {
      setShowFeedback(false);
      setFeedbackNotice('Спасибо! Сообщение отправлено команде.');
    }}/>
    <LiquidDialog variant="sheet" open={panel !== null} onClose={() => setPanel(null)} title={panel === 'credits' ? 'Источники карты' : panel === 'notifications' ? 'Уведомления' : 'Режим времени'}>
      {panel === 'credits' ? <MapCredits /> : panel === 'notifications' ? <FavoriteNotificationsCard/> : <View style={{ gap: 16 }}>
        <Text style={f.body}>Выберите текущее время или посмотрите, как приложение работает во время фестиваля.</Text>
        <NativePills label="Режим времени" items={[{ id: 'real', label: 'Текущее время' }, { id: 'demo', label: 'Демо фестиваля' }]} selected={mode} onSelect={value => { if (ready) void setMode(value === 'demo' ? 'demo' : 'real'); }}/>
        <Text style={f.muted}>{mode === 'demo' ? demoDescription : 'Используются дата и время вашего устройства.'}</Text>
      </View>}
    </LiquidDialog>
    <LiquidDialog variant="sheet" open={widgetHelp} onClose={() => setWidgetHelp(false)} title="Виджет Улетая"><Text style={f.body}>Зажми пустое место на главном экране iPhone. Нажми «Изменить» → «Добавить виджет», найди «Улетай» и выбери размер.</Text><Text style={f.muted}>До фестиваля — таймер и погода в Лагуново. Во время — текущие и ближайшие выступления. Погода обновляется по расписанию iOS. Демо-режим приложения не меняет реальные данные виджета.</Text></LiquidDialog>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 22, paddingTop: 8 },
  section: { gap: 8 },
  caption: { ...appFont('semiBold'), color: '#bfb2bc', fontSize: 12, lineHeight: 18, letterSpacing: .96, textTransform: 'uppercase', paddingHorizontal: 14 },
  group: { overflow: 'hidden' },
  row: { minHeight: 54, justifyContent: 'flex-start', paddingHorizontal: 16, backgroundColor: 'transparent', borderRadius: 0 },
  rowLabel: { ...appFont('semiBold'), fontSize: 15, lineHeight: 21 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,.07)', marginLeft: 44 },
  note: { paddingHorizontal: 14 },
  updateNotice: { paddingLeft: 44, paddingBottom: 12 },
});
