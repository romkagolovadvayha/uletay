import React, { useEffect, useRef, useState } from 'react';
import { artistWishesStore } from '../api/artistWishesStore';
import { useArtistWishes } from '../hooks/useArtistWishes';
import { getArtistWishId } from '../../shared/artist-identity';
import { API_BASE_URL } from '../config/api';
import { formatWishVoteCount, getArtistExpectationRating } from '../../shared/artist-wishes';
import { FestivalIcon } from './FestivalIcon.web';
import { FavoriteParticles } from './FavoriteBurst.web';
import { LiquidDialog } from './LiquidDialog';
import { DeferredIonicons } from './DeferredIonicons';

export function ArtistExpectation({artistId,year}:{artistId:string;year:number}){
  const id=getArtistWishId(artistId);
  const {feed,mine,pending,session,error,authRequired,focused,refresh,toggle}=useArtistWishes(year);
  const rating=feed?getArtistExpectationRating(feed,id):null,voted=mine.has(id);
  const [login,setLogin]=useState(false),button=useRef<HTMLButtonElement>(null);
  const [burst,setBurst]=useState<{id:number;x:number;y:number}|null>(null);
  useEffect(()=>{if(!burst)return;const timer=setTimeout(()=>setBurst(null),900);return()=>clearTimeout(timer);},[burst]);
  const vote=()=>{
    if(!session?.user){setLogin(true);return;}
    const added=toggle(id);
    if(added&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){const rect=button.current?.querySelector('svg')?.getBoundingClientRect();if(rect)setBurst(previous=>({id:(previous?.id||0)+1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}));}else setBurst(null);
  };
  return <section className="fest-expectation" aria-labelledby="artist-expectation-title">
    <header><h2 id="artist-expectation-title">Ждут на Улетай</h2></header>
    {rating?<><div className="fest-expectation-numbers"><div><strong>{rating.support.toLocaleString('ru')}</strong><span>{formatWishVoteCount(rating.support).replace(/^[\d\s\u00a0]+/,'')}</span></div><div className="fest-expectation-place"><strong>{rating.rank?`№ ${rating.rank}`:'—'}</strong><span>{rating.rank?'среди ожидаемых':'пока без голосов'}</span></div></div>
      <button ref={button} type="button" className="fest-button fest-expectation-vote" aria-label={voted?'Снять голос за артиста':'Голосовать за артиста'} aria-pressed={voted} aria-busy={pending.has(id)} onClick={()=>void vote()}><FestivalIcon name="heart" filled={voted} size={20}/>{voted?'Я жду!':'Хочу увидеть'}</button>
    </>:!error?<p role="status" className="fest-muted">Считаем голоса…</p>:null}
    {error?<p className="fest-expectation-error" role="status">{error} <button type="button" className="fest-text-button" onClick={()=>void refresh()}>Повторить</button></p>:null}
    {!error&&burst?<FavoriteParticles key={burst.id} origin={burst}/>:null}
    <LiquidDialog open={focused&&(login||authRequired)} onClose={()=>{setLogin(false);if(authRequired)artistWishesStore.setSession(null);}} title="Пусть тебя услышат" description="Войди через VK, чтобы голосовать за любимых артистов." variant="sheet">{focused&&(login||authRequired)?<a className="fest-button fest-vk-login" rel="nofollow" href={`${API_BASE_URL}/chat/auth/vk?returnTo=${encodeURIComponent(window.location.pathname)}`}><span aria-hidden="true"><DeferredIonicons name="logo-vk" size={28} color="#fff"/></span>Войти через VK</a>:null}</LiquidDialog>
  </section>;
}
