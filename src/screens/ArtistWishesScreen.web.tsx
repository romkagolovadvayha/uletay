import { artistHref, RouteLink } from '../components/RouteLink.web';
import { ScreenHeader } from '../components/ScreenHeader';
import React,{useDeferredValue,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {artistWishesStore} from '../api/artistWishesStore';
import {useArtistWishes} from '../hooks/useArtistWishes';
import {API_BASE_URL} from '../config/api';
import {FestivalIcon} from '../components/FestivalIcon.web';
import {FestivalSearch} from '../components/FestivalControls.web';
import {LiquidDialog} from '../components/LiquidDialog';
import {DeferredIonicons} from '../components/DeferredIonicons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {MoreStackParamList} from '../navigation/types';
import {useAppData} from '../context/DataContext';
import {sortWishArtists,normalizeWishArtistName} from '../../shared/artist-wishes';
function WishImage({url}:{url:string}){const [failed,setFailed]=useState(false);return url&&!failed?<img src={url} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<span className="fest-wish-placeholder"><FestivalIcon name="music" size={28}/></span>;}
export function ArtistWishesScreen({navigation}:NativeStackScreenProps<MoreStackParamList,'ArtistWishes'>){
  const {data}=useAppData();
  const availableArtistIds=useMemo(()=>new Set(data.headliners.map(artist=>artist.id)),[data.headliners]);
  const {feed,mine,pending,session,error,authRequired,focused,refresh:load,toggle}=useArtistWishes(data.festival.year);
  const [query,setQuery]=useState('');const deferred=useDeferredValue(query);const [search,setSearch]=useState(false);const searchButton=useRef<HTMLButtonElement>(null);
  const [limit,setLimit]=useState(60);
  const layoutContext=useRef('');
  const [onlyMine,setOnlyMine]=useState(false);const [login,setLogin]=useState(false);const [notice,setNotice]=useState('');const [burst,setBurst]=useState<string|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);const list=useRef<HTMLOListElement>(null);const positions=useRef(new Map<string,number>());const flights=useRef<Animation[]>([]);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);flights.current.forEach(animation=>animation.cancel());},[]);
  useEffect(()=>{if(!notice)return;const timeout=setTimeout(()=>setNotice(''),2400);return()=>clearTimeout(timeout);},[notice]);
  const artists=useMemo(()=>{const needle=normalizeWishArtistName(deferred);return sortWishArtists(feed?.artists||[]).filter(artist=>(!onlyMine||mine.has(artist.id))&&[artist.name,...(artist.aliases||[])].some(name=>normalizeWishArtistName(name).includes(needle)));},[feed,onlyMine,mine,deferred]);
  useLayoutEffect(()=>{const rows=Array.from(list.current?.querySelectorAll<HTMLElement>('[data-wish-id]')||[]);const next=new Map<string,number>();const context=deferred+'|'+onlyMine+'|'+limit;const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||layoutContext.current!==context;layoutContext.current=context;flights.current.forEach(animation=>animation.cancel());flights.current=[];for(const row of rows){const id=row.dataset.wishId!;const top=row.offsetTop;next.set(id,top);const previous=positions.current.get(id);if(!reduce&&previous!==undefined&&Math.abs(previous-top)>1)flights.current.push(row.animate([{transform:`translateY(${previous-top}px)`},{transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'}));}positions.current=next;},[artists,limit,deferred,onlyMine]);
  const vote=(id:string)=>{
    if(!session?.user){setLogin(true);return;}
    const voted=toggle(id);if(voted===null)return;
    setNotice(voted?'Жду на Улетай!':'Голос снят');
    if(timer.current)clearTimeout(timer.current);
    if(voted&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){setBurst(id);timer.current=setTimeout(()=>setBurst(null),900);}else setBurst(null);
  };
  const max=Math.max(1,...(feed?.artists.map(artist=>artist.support)||[]));const closeSearch=()=>{setSearch(false);setQuery('');setLimit(60);searchButton.current?.focus({preventScroll:true});};
  const authError=new URLSearchParams(window.location.search).has('auth');
  return <section className="fest-screen fest-wishes" aria-label="Пожелания артистов"><div className="fest-inner" style={{ paddingTop: 0 }}>
    <ScreenHeader back inset title="Кого ждёте?"><div className="fest-tools fest-wish-tools"><button type="button" className="fest-section-tab" aria-pressed={onlyMine} onClick={()=>{if(!session?.user){setLogin(true);return;}setOnlyMine(!onlyMine);setLimit(60);}}>Мои{mine.size?` · ${mine.size}`:''}</button><button ref={searchButton} type="button" className="fest-icon" aria-label={search?'Закрыть поиск':'Найти артиста для голосования'} aria-expanded={search} onClick={()=>search?closeSearch():setSearch(true)}><FestivalIcon name={search?'close':'search'}/></button></div></ScreenHeader>
    <FestivalSearch open={search} value={query} onChange={value=>{setQuery(value);setLimit(60);}} onClose={closeSearch} placeholder="Кого хочешь услышать?"/>
    {error?<div className="fest-notice fest-error" role="alert">{error} <button type="button" className="fest-text-button" onClick={()=>void load()}>Повторить</button></div>:null}
    {authError?<p className="fest-notice" role="status">Вход через VK не завершён. Попробуй ещё раз.</p>:null}
    <p className="fest-wish-status" role="status" aria-live="polite">{!error&&(notice||(!feed?'Загружаем пожелания…':''))}</p>
    <ol className="fest-wish-list" ref={list}>{artists.slice(0,limit).map(artist=><li key={artist.id} data-wish-id={artist.id} className="fest-wish-row" data-voted={mine.has(artist.id)}>
      <span className="fest-wish-progress" aria-hidden="true" style={{transform:`scaleX(${artist.support/max})`}}/>
      <div className="fest-wish-photo"><WishImage url={artist.imageUrl}/></div><div className="fest-wish-copy"><h2>{artist.name}</h2><div className="fest-wish-counts"><strong>{artist.support.toLocaleString('ru')} {artist.support%100>=11&&artist.support%100<=14?'голосов':artist.support%10===1?'голос':artist.support%10>=2&&artist.support%10<=4?'голоса':'голосов'}</strong>{artist.confirmed?<span className="fest-wish-confirmed" title={`Уже в лайн-апе ${feed?.year}`}><FestivalIcon name="check" size={12}/>В лайн-апе</span>:null}</div></div>
      {availableArtistIds.has(artist.id)?<RouteLink href={artistHref(artist.id)} className="fest-wish-open" aria-label={`Открыть артиста ${artist.name}`} navigate={()=>navigation.navigate('HeadlinerDetail',{headlinerId:artist.id})}/>:null}
      <button type="button" className="fest-icon fest-wish-vote" aria-label={`${mine.has(artist.id)?'Снять голос за':'Голосовать за'} ${artist.name}`} aria-pressed={mine.has(artist.id)} aria-busy={pending.has(artist.id)} onClick={()=>void vote(artist.id)}><FestivalIcon name="heart" filled={mine.has(artist.id)} size={23}/>{!error&&burst===artist.id?<span className="fest-particles" aria-hidden="true">{Array.from({length:9},(_,i)=><span key={i} style={{'--hx':`${(i-4)*12}px`,'--hy':`${-40-Math.sin(i/8*Math.PI)*45}px`,'--hr':`${(i-4)*20}deg`,animationDelay:`${i*18}ms`} as React.CSSProperties}><FestivalIcon name={i%3===0?'spark':'heart'} size={i%2?12:16} filled/></span>)}</span>:null}</button>
    </li>)}</ol>
    {artists.length>limit?<button type="button" className="fest-button" style={{marginTop:18,width:'100%'}} onClick={()=>setLimit(value=>value+60)}>Показать ещё · {artists.length-limit}</button>:null}
    {feed&&!artists.length?<div className="fest-empty"><h2>{onlyMine?'Пока нет голосов':'Артист не найден'}</h2><p className="fest-muted">{onlyMine?'Вернись к списку и поддержи любимых.':'Попробуй другое написание имени.'}</p><button type="button" className="fest-button" onClick={()=>{setQuery('');setOnlyMine(false);}}>Показать всех</button></div>:null}
    <p className="fest-muted fest-wish-footer">Пожелания помогают услышать сообщество. Участие артиста подтверждается только в лайн-апе.</p>
    <LiquidDialog open={focused&&(login||authRequired)} onClose={()=>{setLogin(false);if(authRequired)artistWishesStore.setSession(null);}} title="Пусть тебя услышат" description="Войди через VK, чтобы голосовать. Один аккаунт — один голос за каждого артиста." variant="sheet">{focused&&(login||authRequired)?<a className="fest-button fest-vk-login" rel="nofollow" href={`${API_BASE_URL}/chat/auth/vk?returnTo=%2Fwishes`}><span aria-hidden="true"><DeferredIonicons name="logo-vk" size={28} color="#fff"/></span>Войти через VK</a>:null}</LiquidDialog>
  </div></section>;
}
