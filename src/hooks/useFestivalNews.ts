import {useCallback,useEffect,useMemo,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { apiFetch } from '../api/apiFetch';
import { readNotificationEntries, type FestivalNotification } from '../../shared/notification-feed';
import { readNotificationInbox, subscribeNotificationInbox } from '../utils/notificationInbox';
import { visitorNews } from '../utils/visitorNews';
import {useFavorites} from './useFavorites';

const CACHE='uletay-news-cache-v1';
const SEEN='uletay-news-seen-v1';
async function load(key:string) {
  try {return JSON.parse(await AsyncStorage.getItem(key) || '[]');} catch {return [];}
}
export function useFestivalNews(focused:boolean, provided?:FestivalNotification[], loader?:()=>Promise<FestivalNotification[]>) {
  const {planChanges}=useFavorites();
  const [remote,setRemote]=useState<FestivalNotification[]>([]);
  const [local,setLocal]=useState<FestivalNotification[]>([]);
  const [seen,setSeen]=useState(new Set<string>());
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(true);
  const [attempt,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    void load(SEEN).then(list=>{
      if(active && Array.isArray(list)) setSeen(prev=>new Set([...list.filter(x=>typeof x==='string').slice(-200),...prev]));
    });
    if(provided) return ()=>{active=false;};
    void readNotificationInbox().then(rows=>{if(active)setLocal(rows);});
    const stop=subscribeNotificationInbox(setLocal);
    return ()=>{active=false;stop();};
  },[provided]);
  useEffect(()=>{
    if(!focused)return;
    const controller=new AbortController();
    let running=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const web=Platform.OS==='web' && typeof document!=='undefined';
    const refresh=async()=>{
      if(running||controller.signal.aborted||(web&&document.hidden))return;
      running=true;
      if(timer)clearTimeout(timer);
      try {
        let rows;
        if(loader) rows=await loader();
        else {
          const response=await apiFetch('/notifications',{headers:{Accept:'application/json'},signal:controller.signal});
          if(!response.ok)throw Error('Notifications unavailable');
          rows=(await response.json()).items;
        }
        if(!Array.isArray(rows))throw Error('Invalid notifications');
        if(controller.signal.aborted)return;
        const next=readNotificationEntries(rows);
        setRemote(next);
        setError(false);
        void AsyncStorage.setItem(CACHE,JSON.stringify(next)).catch(()=>{});
      }catch{
        if(!controller.signal.aborted)setError(true);
      }finally{
        running=false;
        if(!controller.signal.aborted){
          setLoading(false);
          timer=setTimeout(()=>void refresh(),300000);
        }
      }
    };
    void load(CACHE).then(value=>{
      if(!controller.signal.aborted){
        setRemote(readNotificationEntries(value));
        void refresh();
      }
    });
    if(web){
      window.addEventListener('online',refresh);
      document.addEventListener('visibilitychange',refresh);
    }
    return ()=>{
      controller.abort();
      if(timer)clearTimeout(timer);
      if(web){
        window.removeEventListener('online',refresh);
        document.removeEventListener('visibilitychange',refresh);
      }
    };
  },[focused,attempt,loader]);
  const items=useMemo(()=>visitorNews(planChanges,remote,provided??local),[planChanges,remote,provided,local]);
  const unread=items.filter(row=>!seen.has(row.id)).length;
  const markRead=useCallback((ids:string[])=>{
    const next=new Set([...seen,...ids].slice(-200));
    setSeen(next);
    void AsyncStorage.setItem(SEEN,JSON.stringify([...next])).catch(()=>{});
  },[seen]);
  return {items,unread,seen,markRead,error,loading,retry:()=>{setLoading(true);reload(x=>x+1);}};
}
export type FestivalNews = ReturnType<typeof useFestivalNews>;
