import React from 'react';
import { APP_STORES } from '../constants/appDownload';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { trackWebEvent } from '../utils/webAnalytics';
import { FestivalIcon } from './FestivalIcon.web';

export function storesForDevice(device?: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>) {
  if (!device) return APP_STORES;
  if (/iPhone|iPad|iPod/i.test(device.userAgent) ||
      (device.platform === 'MacIntel' && device.maxTouchPoints > 1)) {
    return APP_STORES.filter(store => store.name === 'App Store');
  }
  if (/Android/i.test(device.userAgent)) return APP_STORES.filter(store => store.name !== 'App Store');
  return APP_STORES;
}

export function DownloadLinks({ placement, onSelect }: {
  placement: 'settings' | 'banner'; onSelect?: () => void;
}) {
  const stores = storesForDevice(typeof navigator === 'undefined' ? undefined : navigator);
  return <div style={{display:'grid', gap:10}}>
    <p className="fest-muted" style={{margin:'0 0 6px'}}>«Улетай» напомнит о выступлениях и предупредит о переносах.</p>
    {stores.map(store => <a key={store.name} className="fest-button fest-store-button"
      style={{display:'flex',alignItems:'center',justifyContent:'flex-start',gap:14,minHeight:56,border:0,borderRadius:16}}
      href={store.href} target="_blank" rel="noopener noreferrer"
      onClick={() => {
        trackWebEvent('app_store_click', {store:store.name, placement});
        onSelect?.();
      }}>
      <img src={store.image} alt="" width={32} height={32}/>
      <span style={{flex:1,textAlign:'left'}}>{store.name}</span>
      <FestivalIcon name="external" size={17}/>
    </a>)}
  </div>;
}

export function FavoriteNotificationsCard() {
  const { enabled, busy, feedback, disableNotifications } = useNotificationSettings();
  if (!enabled) return <DownloadLinks placement="settings"/>;
  return <div style={{display:'grid',gap:14}}>
    <p className="fest-muted" style={{margin:0}}>Уведомления в этом браузере включены.</p>
    <button type="button" disabled={busy} className="fest-button" onClick={()=>void disableNotifications()}>
      {busy ? 'Отключаем…' : 'Отключить'}
    </button>
    {feedback && <p className="fest-muted" role="status">{feedback}</p>}
  </div>;
}
