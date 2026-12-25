import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useAppData } from '../context/DataContext';
import { saveFestivalSnapshot } from '../api/appDataApi';
import { festivalDataSummary, formatVerificationTime, isBrowserShellSaved, offlineWarning } from '../utils/festivalOffline';
import { festivalNative as f } from '../theme/native-festival';
import { appFont } from '../theme/typography';
import { NativeButton } from './festival-native/native-controls';

function useOfflineStatus() {
  const state = useAppData();
  const { isOffline, refreshFailed, lastFetchedAt, dataSource } = state;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  const warning = offlineWarning(isOffline, refreshFailed, lastFetchedAt, now);
  const detail = dataSource === 'fallback' ? 'Открыта встроенная версия' :
    dataSource === 'demo' ? 'Открыта демоверсия' :
    (warning && dataSource === 'cache' ? 'Сохранённые данные. ' : '') + formatVerificationTime(lastFetchedAt);
  return { ...state, warning, detail };
}

export function OfflineNotice() {
  const { warning, detail, dataSource, refreshData, isLoading } = useOfflineStatus();
  if (!warning || dataSource === 'demo') return null;
  return <View style={styles.warning}>
    <View style={styles.copy} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{warning}</Text>
      <Text style={f.muted}>{detail}</Text>
    </View>
    <NativeButton label={isLoading ? 'Проверяем…' : 'Обновить'} busy={isLoading}
      onPress={() => void refreshData(true)} style={styles.retry}/>
  </View>;
}

export function OfflinePanel() {
  const { warning, detail, refreshData, isLoading, dataSource, data } = useOfflineStatus();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'saved' | 'storage' | 'network' | null>(null);
  const [savedRevision, setSavedRevision] = useState<string>();
  const [shellSaved, setShellSaved] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let active = true;
    const check = () => {
      void isBrowserShellSaved().then(saved => { if (active) setShellSaved(saved); });
    };
    check();
    navigator.serviceWorker?.addEventListener('controllerchange', check);
    return () => {
      active = false;
      navigator.serviceWorker?.removeEventListener('controllerchange', check);
    };
  }, []);
  const download = async () => {
    if (saving || isLoading) return;
    setSaving(true);
    setStatus(null);
    try {
      const result = await refreshData(true);
      if (result.status !== 'fresh') {
        setStatus('network');
        return;
      }
      const saved = await saveFestivalSnapshot(result.cached);
      if (Platform.OS === 'web') setShellSaved(await isBrowserShellSaved());
      setSavedRevision(saved ? result.cached.data.revision : undefined);
      setStatus(saved ? 'saved' : 'storage');
    } finally {
      setSaving(false);
    }
  };
  const demo = dataSource === 'demo';
  const message = status === 'storage' ? 'Не удалось сохранить копию. Проверьте свободное место и доступ к хранилищу.' :
    status === 'network' && warning ? 'Проверьте соединение и попробуйте ещё раз. Предыдущие данные не удалены.' :
    status === 'saved' && savedRevision === data.revision && !warning ? 'Данные сохранены на устройстве.' : '';
  return <View style={styles.panel}>
    <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
      {warning ? <Text style={styles.title}>{warning}</Text> : null}
      <Text style={styles.title}>{detail}</Text>
      {message ? <Text style={f.body}>{message}</Text> : null}
    </View>
    {demo ? <Text style={f.body}>Чтобы скачать действующие данные фестиваля, выберите «Текущее время».</Text> :
      <>
        <Text style={f.body}>{festivalDataSummary(data)}</Text>
        <NativeButton primary icon="cloud-download-outline" busy={saving || isLoading}
          label={saving ? 'Сохраняем…' : 'Скачать для фестиваля'} onPress={() => void download()}/>
        {!shellSaved ? <Text style={styles.title}>Оставьте вкладку открытой. Для повторного запуска может понадобиться интернет.</Text> : null}
        <Text style={f.muted}>{shellSaved ? 'Карта фестиваля доступна без интернета. ' : ''}Для загрузки фото, чата и обновлений нужна сеть. Сохраните билет отдельно. Мой план и список вещей сохранятся.</Text>
      </>}
  </View>;
}

const styles = StyleSheet.create({
  warning: { ...f.glass, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,200,80,.10)' },
  copy: { flexGrow: 1, flexBasis: 165, gap: 2 },
  title: { ...f.body, ...appFont('semiBold') },
  retry: { minHeight: 44, paddingHorizontal: 12 },
  panel: { ...f.glass, padding: 16, gap: 12 },
});
