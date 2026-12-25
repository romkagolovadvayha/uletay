import { getArtistWishId } from '../../shared/artist-identity';
import { programArtistIds } from '../utils/artistSlots';
import React, {useState} from 'react';
import {Text, View} from 'react-native';
import {useLinkTo} from '@react-navigation/native';
import {useAppData} from '../context/DataContext';
import {useFavorites} from '../hooks/useFavorites';
import {useProgramNotice} from '../hooks/useProgramNotice';
import type {Headliner} from '../types';
import {encodeSeoRouteId} from '../seo/seoRouteUtils';
import {formatDayMonthLabel, isFestivalFinished} from '../utils/scheduleHelpers';
import {getEndDateTime, getEventTiming, parseDateTime} from '../utils/performanceTime';
import {festivalNative as f} from '../theme/native-festival';
import {FestivalEventCard} from './FestivalEventCard';
import {NativeButton} from './festival-native/native-controls';
import {LiquidDialog} from './LiquidDialog';

export function ArtistProgram({artist,now}:{artist:Headliner;now:Date}) {
  const {data} = useAppData();
  const {festival} = data;
  const favorites = useFavorites();
  const linkTo = useLinkTo();
  const [show,setShow] = useState(false);
  const notice = useProgramNotice(festival.year,'schedule',show,()=>setShow(false));
  const ids = programArtistIds(artist);
  const events = favorites.program.filter(e=>ids.has(getArtistWishId(e.headlinerId))).map(event=>({
    ...event, ...getEventTiming(parseDateTime(event.date,event.startTime),
      getEndDateTime(event.date,event.startTime,event.endTime),now),
  })).sort((a,b)=>Number(a.status==='past')-Number(b.status==='past'));
  if (!events.length) {
    if (!artist.years.includes(festival.year) || isFestivalFinished(festival.startDate,festival.endDate,data.schedule,now)) return null;
    return <View style={{alignItems:'center',gap:12}}>
      <Text style={[f.body,{textAlign:'center'}]}>В составе {festival.year} · Время уточняется</Text>
      {!favorites.program.some(e=>e.kind==='performance') && <NativeButton icon="notifications-outline"
        label={notice.newsLabel} onPress={()=>setShow(true)}/>}
      <LiquidDialog variant="sheet" {...notice.newsDialog}/>
    </View>;
  }
  return <View style={{gap:10}}>
    {events.map(({key,...event})=>{
      const path=(event.kind==='performance'?'/schedule/live/':'/autographs/')+encodeURIComponent(encodeSeoRouteId(event.id));
      return <FestivalEventCard key={key} {...event} subtitle={formatDayMonthLabel(event.date)+' · '+event.place}
        href={path} onPress={()=>linkTo(path)} label={event.saved?'В плане':'В программе'}
        onToggleFavorite={()=>event.kind==='performance'?favorites.toggleFavorite(event.id):favorites.toggleAutographFavorite(event.id)}/>;
    })}
  </View>;
}
