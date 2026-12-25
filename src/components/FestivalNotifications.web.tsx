import React,{useState} from 'react';
import type {FestivalNews} from '../hooks/useFestivalNews';
import {FestivalIcon} from './FestivalIcon.web';
import {LiquidDialog} from './LiquidDialog';

export function FestivalNotifications({focused=true,onNavigate,news,openRequested,onRequestClosed}:{
  focused?:boolean;openRequested?:boolean;onRequestClosed?:()=>void;onNavigate:(path:string)=>Promise<void>;news:FestivalNews;
}) {
  const [manualOpen,setManualOpen]=useState(false);
  const {items,unread,markRead,error,loading,seen,retry}=news;
  const open=focused&&(manualOpen||!!openRequested);
  const show=()=>setManualOpen(true);
  const close=()=>{setManualOpen(false);if(openRequested)onRequestClosed?.();};
  return <>
    <button type="button" className="fest-icon fest-notifications-trigger" aria-label={unread ? `Уведомления, непрочитанных ${unread}` : 'Уведомления'} aria-haspopup="dialog" aria-expanded={open} onClick={show}><FestivalIcon name="bell"/>{unread?<span className="fest-notification-badge" aria-hidden="true">{unread>9?'9+':unread}</span>:null}</button>
    <LiquidDialog open={open} onClose={close} title="Уведомления" variant="sheet">
      {error?<div className="fest-notice fest-error" role="status">Не удалось обновить уведомления. <button className="fest-text-button" type="button" onClick={retry}>Повторить</button></div>:null}
      {unread?<button className="fest-text-button" type="button" onClick={()=>markRead(items.map(item=>item.id))}>Отметить всё прочитанным</button>:null}
      {items.length?<div className="fest-notification-list">{items.map(item=><button key={item.id} className="fest-notification-row" type="button" data-unread={!seen.has(item.id)} data-plan={item.id.startsWith('plan-')} onClick={()=>{markRead([item.id]);close();void onNavigate(item.url);}}><span className="fest-notification-symbol"><FestivalIcon name={item.id.startsWith('fav-')||item.id.startsWith('plan-')?'calendar':'bell'} size={20}/></span><span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('ru-RU',{timeZone:'Europe/Samara',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time><strong>{item.title}</strong><span className="fest-notification-body">{item.body}</span></span></button>)}</div>:<div className="fest-empty" role="status"><FestivalIcon name="bell" size={42}/><h3>{loading?'Загружаем уведомления…':error?'Нет сохранённых уведомлений':'Пока тихо'}</h3>{!loading?<p className="fest-muted">Здесь появятся сообщения организаторов и полученные напоминания об избранных событиях.</p>:null}</div>}
    </LiquidDialog>
  </>;
}
