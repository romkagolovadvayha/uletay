import React, { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp, type NavigationProp } from '@react-navigation/native';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import type { ScheduleStackParamList } from '../navigation/types';
import { SITE_URL } from '../seo/site';
import { planConflicts } from '../utils/planChanges';
import { comparePlan, encodePlan, planPages } from '../utils/sharePlan';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import { NativeButton } from './festival-native/native-controls';
import { LiquidDialog } from './LiquidDialog';
import { ArtistImage } from './ArtistImage';
import { PlanPoster } from './PlanPoster';
import { festivalNative as f } from '../theme/native-festival';
import { colors } from '../theme/colors';

export function PlanShareButton() {
  const {data,isInitialLoading} = useAppData();
  const favorites = useFavorites();
  const navigation = useNavigation<NavigationProp<ScheduleStackParamList,'ScheduleMain'>>();
  const route = useRoute<RouteProp<ScheduleStackParamList,'ScheduleMain'>>();
  const token = route.params?.compare;
  const [open,setOpen] = useState(false);
  const [index,setIndex] = useState(0);
  const [message,setMessage] = useState('');
  const [fallback,setFallback] = useState('');
  const {program,planEvents:mine} = favorites;
  const {year} = data.festival;
  const pages = planPages(mine);
  const current = Math.min(index, pages.length-1);
  const page = pages[current];
  const comparison = comparePlan(program,year,token);
  const close = () => {
    if (token) navigation.setParams({compare:undefined});
    setOpen(false);
    setMessage('');
    setFallback('');
    setIndex(0);
  };
  const share = async () => {
    const base = Platform.OS === 'web' ? window.location.origin : SITE_URL;
    const url = base + '/schedule?view=plan&compare=' + encodeURIComponent(encodePlan(year,mine));
    const title = 'Мой план · Улетай '+year;
    try {
      if (Platform.OS !== 'web') await Share.share({title,message:title+'\n'+url});
      else if (navigator.share) await navigator.share({title,url});
      else {
        await navigator.clipboard.writeText(url);
        setMessage('Ссылка на весь план скопирована');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setFallback(url);
    }
  };
  if (!mine.length && !token && !open) return null;
  return <>
    {mine.length > 0 && <NativeButton icon="share-outline" label="Поделиться" onPress={()=>setOpen(true)}
      style={{minHeight:38,paddingVertical:7,paddingHorizontal:13}}/>}
    <LiquidDialog variant="sheet" open={open || !!token} title={token?'Сравнить планы':'Поделиться планом'} onClose={close}>
      <View style={{gap:12}}>
      {token ? (isInitialLoading || !favorites.isReady) ? <Text style={f.muted}>Загружаем программу…</Text> : !comparison ? (
        <Text style={f.body}>Ссылка повреждена или относится к другому фестивалю.</Text>
      ) : <>
        <Text style={[f.body,{color:colors.primary}]}>Общих событий · {comparison.common.length} из {comparison.friend.length}</Text>
        {!!comparison.unavailable && <Text style={f.muted}>Нет в текущей программе · {comparison.unavailable}</Text>}
        {favorites.lastEdit && <NativeButton label="Отменить последнее изменение" onPress={favorites.undoFavorite}/>}
        {comparison.friend.map(row => <View key={row.key} style={[f.glass,{padding:12,gap:9}]}>
          <View style={{flexDirection:'row',gap:10,alignItems:'center'}}>
            <ArtistImage imageUrl={row.imageUrl} artist={row.artist} alt="" style={{width:58,height:58,borderRadius:12}}/>
            <View style={{flex:1,gap:3}}>
              <Text style={f.body}>{row.artist}</Text>
              <Text style={f.muted}>{formatDayMonthLabel(row.date)} · {row.startTime}–{row.endTime}</Text>
              <Text style={f.muted}>{row.place}</Text>
            </View>
          </View>
          {row.saved ? <Text style={[f.muted,{color:colors.primary}]}>✓ В обоих планах</Text> :
          <NativeButton label="Добавить в мой план"
            onPress={()=>{
              const add=()=>row.kind==='autograph'?favorites.toggleAutographFavorite(row.id):favorites.toggleFavorite(row.id);
              if(planConflicts(row,mine).length){ close(); setTimeout(add,300); }
              else add();
            }}/>}
        </View>)}
      </> : !page ? <Text style={f.muted}>В плане пока нет событий.</Text> : <>
        <NativeButton primary icon="link-outline" label="Ссылка для сравнения планов" onPress={()=>void share()}/>
        <Text style={f.muted}>По ссылке видны все выбранные события на момент отправки. Картинкой можно отправить одну страницу.</Text>
        {message ? <Text accessibilityLiveRegion="polite" style={f.body}>{message}</Text>:null}
        {fallback ? <Text selectable style={f.body}>{fallback}</Text>:null}
        {pages.length > 1 && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <NativeButton label="Назад" disabled={current===0} onPress={()=>setIndex(current-1)}/>
          <Text style={f.muted}>{current+1} / {pages.length}</Text>
          <NativeButton label="Далее" disabled={current===pages.length-1} onPress={()=>setIndex(current+1)}/>
        </View>}
        <PlanPoster key={current} events={page} year={year}/>
      </>}
      </View>
    </LiquidDialog>
  </>;
}
