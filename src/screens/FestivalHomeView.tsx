import { RouteLink } from '../components/RouteLink.web';
import { formatFestivalDateRange } from '../utils/festivalContent';
import { VENUE } from '../../shared/public-facts';
import { HERO_POSTER_SOURCE } from '../utils/heroPosterSource.web';
import { trackWebEvent } from '../utils/webAnalytics';
import { readPreference, savePreference, useHeroVideo } from '../hooks/useHeroVideo.web';
import React, { useMemo, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import { CountdownTimer } from '../components/CountdownTimer';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { FestivalArtistTile } from '../components/FestivalArtistTile.web';
import { FestivalWeather } from '../components/FestivalWeather.web';
import { FestivalNotifications } from '../components/FestivalNotifications.web';
import { APP_STORES } from '../constants/appDownload';
import { getArtistGenres } from '../utils/musicGenres';
import { isFestivalFinished, isFestivalOngoing, parseDateTime } from '../utils/scheduleHelpers';
import { useNow } from '../hooks/useNow';
import type { FestivalNotification } from '../../shared/notification-feed';
import type { FestivalWeather as Weather } from '../../shared/festival-weather';
import type { FestivalHomeAction, FestivalHomeModel } from './festivalHomeModel';
import { getHomeHeroEyebrow } from '../theme/homeHero';

export type FestivalHomeViewProps = {
  model: FestivalHomeModel;
  focused: boolean;
  loading?: boolean;
  savedIds: string[];
  showDownloads: boolean;
  topInset?: number;
  localNotifications?: FestivalNotification[];
  onAction: (action: FestivalHomeAction) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onNavigatePath: (path: string) => Promise<void>;
  onExternalLink?: (url: string) => Promise<void>;
  loadWeather?: () => Promise<Weather>;
  loadNotifications?: () => Promise<FestivalNotification[]>;
};
const SECONDS_KEY = 'uletay:countdown-seconds';

function HomeAction({model,onAction}:{model:FestivalHomeModel;onAction:FestivalHomeViewProps['onAction']}) {
  const now=useNow(30_000),festival=model.festival;
  const ongoing=isFestivalOngoing(festival.startDate,festival.endDate,now)&&!isFestivalFinished(festival.startDate,festival.endDate,model.schedule,now);
  return <div className="fest-hero-actions"><RouteLink href={ongoing?'/schedule':'/headliners/'+festival.year} className="fest-button" data-primary="true" navigate={()=>void onAction(ongoing?{type:'schedule'}:{type:'lineup',year:festival.year})}>{ongoing?'Расписание выступлений':'Кто приедет?'}</RouteLink></div>;
}

export function FestivalHomeView({model,focused,loading=false,savedIds,showDownloads,topInset=0,localNotifications,onAction,onToggleFavorite,onNavigatePath,onExternalLink,loadWeather,loadNotifications}:FestivalHomeViewProps) {
  const {festival,center,artists,lineupYear,hasCurrent}=model;
  const videoRef = useRef<HTMLVideoElement>(null);
  const video = useHeroVideo(focused, loading, videoRef);
  const now = useNow(30_000);
  const [heroFailed, setHeroFailed] = useState(false);
  const [showSeconds, setShowSeconds] = useState(() => readPreference(SECONDS_KEY) !== '0');
  const toggleSeconds = () => { savePreference(SECONDS_KEY, !showSeconds); setShowSeconds(!showSeconds); };
  const festivalStart=useMemo(()=>parseDateTime(festival.startDate,'12:00'),[festival.startDate]);
  const hero=heroFailed?HERO_POSTER_SOURCE.uri:model.heroImageUrl||HERO_POSTER_SOURCE.uri;
  const place=festival.locationShort.split(',').at(-1)?.trim().replace(/^(?:с|д|дер|пос)\.\s*/i,'')||'Лагуново';
  return <section className="fest-screen" aria-label="Главная"><div className="fest-home-layout">
    <div className="fest-hero">
      {video.enabled&&!video.failed?<video ref={videoRef} className="fest-hero-media" src={Asset.fromModule(require('../../assets/videos/background.webm')).uri} poster={hero} preload="none" muted loop playsInline controls={false} disablePictureInPicture aria-hidden="true" onError={video.onError}/>:<img className="fest-hero-media" src={hero} alt="Рок-фестиваль Улетай: сцена и зрители" fetchPriority="high" onError={()=>setHeroFailed(true)}/>}
      <div className="fest-hero-top" style={topInset?{paddingTop:16+topInset}:undefined}><FestivalWeather key={`${center?.latitude}:${center?.longitude}`} focused={focused} place={place} latitude={center?.latitude} longitude={center?.longitude} onExternalLink={onExternalLink} loadWeather={loadWeather}/><div className="fest-hero-tools">
        {!video.failed && <button type="button" className="fest-icon" aria-label={video.enabled ? 'Остановить фоновое видео' : 'Включить фоновое видео'} onClick={video.toggle}><FestivalIcon name={video.enabled ? 'pause' : 'play'}/></button>}
        <FestivalNotifications focused={focused} onNavigate={onNavigatePath} localNotifications={localNotifications} loadNotifications={loadNotifications}/><button type="button" className="fest-icon" aria-label="Поиск артистов" onClick={()=>void onAction({type:'lineup',year:festival.year,search:true})}><FestivalIcon name="search"/></button></div></div>
      <div className="fest-hero-copy"><div className="fest-eyebrow">{getHomeHeroEyebrow(festival)}</div><h1><span>Увидимся на</span><span>Улетай {festival.year}</span></h1><div className="fest-hero-countdown"><CountdownTimer targetDate={festivalStart} festivalStartDate={festival.startDate} festivalEndDate={festival.endDate} performances={model.schedule} appearance="hero" showLiveBadge={false} showSeconds={showSeconds}/>
        {festivalStart.getTime()>now.getTime() && <button type="button" className="fest-text-button" style={{color:'inherit'}} onClick={toggleSeconds}>{showSeconds ? 'Скрыть секунды' : 'Показать секунды'}</button>}</div><HomeAction model={model} onAction={onAction}/></div>
    </div>
    <div className="fest-inner">
      {artists.length?<section aria-labelledby="home-headliners-title"><div className="fest-heading"><div><div className="fest-eyebrow">{hasCurrent?'Участники фестиваля':`Участники фестиваля · ${lineupYear}`}</div><h2 id="home-headliners-title">Хедлайнеры</h2></div><RouteLink href={'/headliners/'+lineupYear} className="fest-pill" navigate={()=>void onAction({type:'lineup',year:lineupYear})}>Все артисты</RouteLink></div><div className="fest-grid">{artists.map(artist=><FestivalArtistTile key={artist.id} id={artist.id} name={artist.name} imageUrl={artist.imageUrl} subtitle={getArtistGenres(artist,1)[0]} onOpen={()=>void onAction({type:'artist',id:artist.id})} saved={savedIds.includes(artist.id)} onSave={()=>void onToggleFavorite(artist.id)}/>)}</div></section>:null}
      <section aria-labelledby="festival-location">
        <h2 id="festival-location">{formatFestivalDateRange(festival)}</h2>
        <p className="fest-muted">{VENUE}</p>
        <nav aria-label="Гид по фестивалю" style={{ display:'flex', flexWrap:'wrap', gap:8, marginTop:14 }}>
          {[['/schedule', 'Расписание'], ['/map', 'Карта'], ['/rules', 'Правила'], ['/foodcourt', 'Фудкорт'], ['/wishes', 'Голосование'], ['/help', 'Помощь']].map(([path, label]) =>
            <RouteLink key={path} href={path} className="fest-pill" navigate={()=>void onNavigatePath(path)}>{label}</RouteLink>)}
          <a className="fest-pill" href="https://uletayfest.ru/" rel="noopener noreferrer" target="_blank">Организатор</a>
        </nav>
      </section>
      {showDownloads?<section className="fest-downloads" aria-labelledby="home-downloads-title"><h2 id="home-downloads-title">Скачать приложение</h2><div className="fest-download-buttons">{APP_STORES.map(store=>{
        const content=<><img src={store.image} alt="" width={32} height={32} loading="lazy" decoding="async"/><span><small>{store.name==='RuStore'?'Скачайте из':'Доступно в'}</small><strong>{store.name}</strong></span></>;
        return <a key={store.name} className="fest-button fest-store-button" data-store={store.name} href={store.href} onClick={()=>trackWebEvent('app_store_click',{store:store.name, placement:'home'})}>{content}</a>;
      })}</div></section>:null}
    </div>
  </div></section>;
}
