import React, { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../navigation/types';
import { useDemoMode } from '../context/DemoModeContext';
import { useAppData } from '../context/DataContext';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { clearOfflineAppCache } from '../utils/clearOfflineAppCache';
import { FavoriteNotificationsCard } from '../components/FavoriteNotificationsCard';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { LiquidDialog } from '../components/LiquidDialog';
import { PRIVACY_POLICY_URL } from '../constants/legal';

function SettingsRow({ icon, title, description, onClick, href, disabled, busy, dialog }: {
  icon: string; title: string; description: string; onClick?: () => void; href?: string; disabled?: boolean; busy?: boolean; dialog?: boolean;
}) {
  const content = <>
    <span className="fest-settings-icon"><FestivalIcon name={icon} size={21}/></span>
    <span className="fest-settings-copy"><span className="fest-settings-title">{title}</span><span className="fest-settings-description">{description}</span></span>
    <span className="fest-settings-trailing">{href ? <FestivalIcon name="external" size={17}/> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>}</span>
  </>;
  return href ? <a className="fest-settings-row" href={href} target="_blank" rel="noopener noreferrer">{content}</a> : <button type="button" className="fest-settings-row" onClick={onClick} disabled={disabled} aria-busy={busy || undefined} aria-haspopup={dialog ? 'dialog' : undefined}>{content}</button>;
}

export function SettingsScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Settings'>) {
  const { mode, ready, setMode, demoDescription } = useDemoMode();
  const { refreshData } = useAppData();
  const notifications = useNotificationSettings();
  const [panel, setPanel] = useState<'time' | 'notifications' | null>(null);
  const [reset, setReset] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const notificationStatus = !notifications.ready ? 'Проверяем настройки…' : notifications.permission === 'denied' ? 'Нет разрешения на устройстве' : notifications.permission === 'unsupported' ? 'Недоступны на этом устройстве' : notifications.enabled ? 'Включены' : 'Выключены';
  const clear = async () => {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await clearOfflineAppCache({ reload: false }); await refreshData(true); setMessage('Данные обновлены. Избранное сохранено.'); setReset(false); }
    catch { setMessage('Не удалось обновить данные. Проверьте соединение и повторите.'); }
    finally { setBusy(false); }
  };
  return <section className="fest-screen fest-settings" aria-labelledby="settings-title">
    <div className="fest-inner">
      <header className="fest-compact-heading">
        <button type="button" className="fest-icon" aria-label="Назад" onClick={() => navigation.goBack()}><FestivalIcon name="back"/></button>
        <h1 id="settings-title">Настройки</h1>
      </header>
      <section className="fest-settings-section" aria-labelledby="settings-app-title">
        <h2 id="settings-app-title">Приложение</h2>
        <div className="fest-settings-group">
          <SettingsRow icon="bell" title="Уведомления" description={notificationStatus} onClick={() => setPanel('notifications')} dialog/>
          <SettingsRow icon="calendar" title="Режим времени" description={mode === 'demo' ? 'Демо фестиваля' : 'Текущее время'} onClick={() => setPanel('time')} dialog/>
        </div>
      </section>
      <section className="fest-settings-section" aria-labelledby="settings-data-title">
        <h2 id="settings-data-title">Данные</h2>
        <div className="fest-settings-group"><SettingsRow icon="refresh" title={busy ? 'Обновляем данные…' : 'Обновить данные'} description="Артисты и расписание. Избранное сохранится" onClick={() => setReset(true)} disabled={busy} busy={busy} dialog/></div>
        {message ? <p className="fest-settings-note" role="status">{message}</p> : null}
      </section>
      <section className="fest-settings-section" aria-labelledby="settings-info-title">
        <h2 id="settings-info-title">Информация</h2>
        <div className="fest-settings-group">
          <SettingsRow icon="document" title="Правила фестиваля" description="Безопасность и бытовая информация" onClick={() => navigation.navigate('FestivalRules')}/>
          <SettingsRow icon="shield" title="Конфиденциальность" description="Как используются ваши данные" href={PRIVACY_POLICY_URL}/>
        </div>
      </section>
    </div>
    <LiquidDialog open={panel !== null} onClose={() => setPanel(null)} title={panel === 'time' ? 'Режим времени' : 'Уведомления'} variant="sheet">
      {panel === 'notifications' ? <FavoriteNotificationsCard/> : <div className="fest-settings-time">
        <p className="fest-muted">Выберите текущее время или посмотрите, как приложение работает во время фестиваля.</p>
        <div className="fest-settings-modes" role="group" aria-label="Режим времени">
          <button type="button" className="fest-pill" disabled={!ready} aria-pressed={mode === 'real'} onClick={() => void setMode('real')}>Текущее время</button>
          <button type="button" className="fest-pill" disabled={!ready} aria-pressed={mode === 'demo'} onClick={() => void setMode('demo')}>Демо фестиваля</button>
        </div>
        <p className="fest-muted" role="status">{mode === 'demo' ? demoDescription : 'Используются дата и время вашего устройства.'}</p>
      </div>}
    </LiquidDialog>
    <LiquidDialog open={reset} onClose={() => { if (!busy) setReset(false); }} title="Обновить данные?" description="Кэш артистов и расписания загрузится заново. Избранное и настройки уведомлений сохранятся." actions={[{ label: 'Отмена', disabled: busy, onPress: () => setReset(false) }, { label: busy ? 'Обновляем…' : 'Обновить', tone: 'primary', disabled: busy, onPress: () => void clear() }]}/>
  </section>;
}
