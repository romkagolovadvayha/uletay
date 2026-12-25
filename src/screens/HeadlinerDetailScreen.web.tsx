import { ArtistProgram } from '../components/ArtistProgram';
import React, { useMemo, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HeadlinersStackParamList, MoreStackParamList } from '../navigation/types';
import { useIsFocused } from '@react-navigation/native';
import { trackWebEvent } from '../utils/webAnalytics';
import { ScreenHeader, ScreenHeaderButton } from '../components/ScreenHeader';
import { ArtistImage } from '../components/ArtistImage';
import { ArtistParticipationYears } from '../components/ArtistParticipationYears.web';
import { ArtistExpectation } from '../components/ArtistExpectation.web';
import { FestivalArtistTile } from '../components/FestivalArtistTile.web';
import { FavoriteBurst } from '../components/FavoriteBurst';
import { YandexMusicLink } from '../components/YandexMusicLink';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { formatLastFmCount, formatTrackDuration } from '../utils/lastfmFormat';
import { getHeadlinerDisplayAlternateNames } from '../utils/headlinerGroups';
import { resolveSimilarHeadliners } from '../utils/headlinerHelpers';
import { resolveTrackYandexArtist } from '../utils/yandexMusic';
import { getArtistGenres } from '../utils/musicGenres';
import { getArtistExpectationYear } from '../utils/artistExpectation';
import { useNow } from '../hooks/useNow';
import { buildArtistShareData, openArtistShare } from '../utils/artistShare.web';
import { resolveArtistProfile } from '../../shared/artist-identity';

type Props=NativeStackScreenProps<HeadlinersStackParamList|MoreStackParamList,'HeadlinerDetail'>;
export function HeadlinerDetailScreen({navigation,route}:Props) {
  const {data,isInitialLoading}=useAppData();const favorites=useFavorites();const [shareMessage,setShareMessage]=useState('');
  const [sharing,setSharing]=useState(false);const sharePending=useRef(false);
  const now=useNow();
  const artist=useMemo(()=>resolveArtistProfile(data.headliners,route.params.headlinerId),[data.headliners,route.params.headlinerId]);
  const allYears=useMemo(()=>[...new Set(artist?.years||[])].sort((a,b)=>b-a),[artist]);
  const similar=useMemo(()=>artist?.lastfm?.similarArtists.length?resolveSimilarHeadliners(data.headliners,artist.id,artist.lastfm.similarArtists):[],[data.headliners,artist]);
  const focused = useIsFocused();
  const seen = useRef<string | null>(null);
  React.useEffect(() => {
    if (!focused) { seen.current = null; return; }
    if (!artist || seen.current === artist.id) return;
    seen.current = artist.id;
    trackWebEvent('artist_open', {artist_id: artist.id, year: allYears[0]});
  }, [artist, focused, allYears]);
  if (!artist) return <section className="fest-screen">
    <ScreenHeader title="Артист" back />
    <div className="fest-inner fest-empty" role="status">
      {isInitialLoading ? 'Загружаем артиста…' : 'Артист не найден'}
    </div>
  </section>;
  const aliases=getHeadlinerDisplayAlternateNames(artist);const profile=artist.lastfm;
  const genres=getArtistGenres(artist);
  const description=artist.description?.trim();
  const showDescription=description&&description.toLocaleLowerCase('ru')!==artist.name.trim().toLocaleLowerCase('ru');
  const years=allYears.filter(y=>y<data.festival.year);
  const expectationYear=getArtistExpectationYear(data,now);
  const share=async()=>{
    if(sharePending.current)return;sharePending.current=true;setSharing(true);setShareMessage('');
    try{
      const result=await openArtistShare(buildArtistShareData(artist.name,window.location.href),{share:typeof navigator.share==='function'?data=>navigator.share(data):undefined,secure:window.isSecureContext});
      if(result==='insecure')setShareMessage('Для системного меню «Поделиться» открой приложение по защищённой HTTPS-ссылке.');
      else if(result==='unsupported')setShareMessage('В этом браузере системное меню «Поделиться» недоступно.');
      else if(result==='failed')setShareMessage('Не удалось открыть меню «Поделиться». Попробуй ещё раз.');
    }finally{sharePending.current=false;setSharing(false);}
  };
  return <section className="fest-screen fest-artist-profile" aria-label={artist.name}><div className="fest-home-layout"><div className="fest-detail-hero">
    <div className="fest-artist-image"><ArtistImage imageUrl={artist.imageUrl} artist={artist.name} variant="hero" style={{width:'100%',height:'100%'}}/></div>
    <ScreenHeader title="" back overlay>
      <FavoriteBurst isFavorite={favorites.isArtistFavorite(artist.id)}
        onToggleFavorite={() => favorites.toggleArtistFavorite(artist.id)} label={artist.name} />
      <ScreenHeaderButton name="share" label="Поделиться артистом"
        busy={sharing} onPress={() => void share()} />
      <YandexMusicLink artist={artist.name} variant="icon" size={24} />
    </ScreenHeader>
    <div className="fest-detail-copy">{aliases.length?<p className="fest-muted fest-artist-alias">{aliases.join(' · ')}</p>:null}<h1>{artist.name}</h1>{showDescription?<p>{description}</p>:null}{genres.length?<div className="fest-tags" aria-label="Жанры">{genres.map(genre=><span key={genre}>{genre}</span>)}</div>:null}</div>
  </div><div className="fest-inner fest-detail-content">
    {shareMessage?<p role="status" className="fest-notice">{shareMessage}</p>:null}
    <div className="fest-artist-section">
      <ArtistProgram artist={artist} now={now}/>
    </div>
    {years.length?<section className="fest-artist-section fest-artist-years" aria-labelledby="artist-years-title"><h2 id="artist-years-title">История участия</h2><ArtistParticipationYears years={years} currentYear={data.festival.year}/></section>:null}
    {profile?<div className="fest-stats fest-artist-stats" aria-label="Статистика прослушиваний"><div><strong>{formatLastFmCount(profile.listeners)}</strong><small>слушателей</small></div><div><strong>{formatLastFmCount(profile.playcount)}</strong><small>прослушиваний</small></div></div>:null}
    {profile?<>
      {profile.topTracks.length?<section className="fest-artist-section" aria-labelledby="artist-tracks-title"><h2 id="artist-tracks-title">Популярные треки</h2><ol className="fest-artist-tracks">{profile.topTracks.slice(0,6).map((track,index)=><li className="fest-artist-track" key={`${track.rank}-${track.name}`}><span className="fest-artist-track-rank" aria-hidden="true">{String(index+1).padStart(2,'0')}</span><div className="fest-artist-track-copy"><strong>{track.name}</strong><small>{formatLastFmCount(track.playcount)} прослушиваний{formatTrackDuration(track.durationSec)?` · ${formatTrackDuration(track.durationSec)}`:''}</small></div><YandexMusicLink artist={resolveTrackYandexArtist(artist,track)} track={track.name} variant="icon"/></li>)}</ol></section>:null}
    </>:null}
    <ArtistExpectation key={`${artist.id}:${expectationYear}`} artistId={artist.id} year={expectationYear}/>
    {similar.length?<section className="fest-artist-section"><h2>Похожие артисты</h2><div className="fest-grid">{similar.map(item=><FestivalArtistTile key={item.id} id={item.id} name={item.name} imageUrl={item.imageUrl} onOpen={()=>navigation.navigate('HeadlinerDetail',{headlinerId:item.id})} onSave={()=>favorites.toggleArtistFavorite(item.id)} saved={favorites.isArtistFavorite(item.id)}/>)}</div></section>:null}
  </div></div></section>;
}
