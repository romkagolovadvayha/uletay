import React,{useEffect,useRef,useState} from 'react';
import { ScrollView,Text,TextInput,View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import type { RootTabParamList } from '../navigation/types';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { festivalRecapLinks } from '../utils/visitorNews';
import { ExternalLink } from './ExternalLink';
import { ArtistImage } from './ArtistImage';
import { MotionPressable } from './MotionPressable';
import { LiquidDialog } from './LiquidDialog';
import { NativeButton } from './festival-native/native-controls';
import { festivalNative as f } from '../theme/native-festival';
import { colors } from '../theme/colors';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';

type Ratings=Record<string,number>;

export function FestivalMemories() {
  const {data,dataSource}=useAppData();
  const {program}=useFavorites();
  const navigation=useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [ratings,setRatings]=useState<Ratings>({});
  const [loadedKey,setLoadedKey]=useState<string>();
  const [failed,setFailed]=useState(false);
  const store='@uletay_memories_'+data.festival.year+(dataSource==='demo'?'_demo':'');
  const ready=loadedKey===store;
  const writes=useRef(Promise.resolve());
  const performances=program.filter(row=>row.kind==='performance');
  const visited=performances.filter(row=>Object.hasOwn(ratings,row.key));
  const planned=performances.filter(row=>row.saved);
  const photos=visited.length?visited:planned.length?planned:performances.slice(0,8);
  const recap=festivalRecapLinks(data.rules,data.festival.year);
  const list=performances.filter(row=>row.search.includes(query.toLowerCase().trim().replace(/ё/g,'е')))
    .sort((a,b)=>Number(b.saved)-Number(a.saved));
  useEffect(()=>{
    let active=true;
    void AsyncStorage.getItem(store).then(raw=>{
      if(!active)return;
      const value=JSON.parse(raw||'{}');
      setRatings(Object.fromEntries(Object.entries(value).filter((x):x is [string,number]=>
        typeof x[1]==='number' && Number.isInteger(x[1]) && x[1]>=0 && x[1]<=5)));
      setLoadedKey(store);
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[store]);
  const save=(id:string,rating?:number)=>{
    const next={...ratings};
    if(rating===undefined)delete next[id];else next[id]=rating;
    setRatings(next);
    writes.current=writes.current.then(()=>AsyncStorage.setItem(store,JSON.stringify(next)))
      .then(()=>setFailed(false)).catch(()=>setFailed(true));
  };
  return <View style={{gap:12,width:'100%',maxWidth:440,marginTop:18}}>
    {recap.map(link=><ExternalLink key={link.url} href={link.url} style={{paddingVertical:10}}>
      <Text style={[f.body,{color:colors.primary}]}>{link.label} ↗</Text>
    </ExternalLink>)}
    {performances.length>0 && <>
      <Text style={[f.body,{textAlign:'center'}]}>{visited.length ? 'Посетил · '+visited.length+' из '+performances.length : planned.length ? 'В моём плане · '+planned.length : 'Артисты фестиваля · '+new Set(performances.map(item=>item.headlinerId)).size}</Text>
      {photos.length>0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>
        {photos.map(e=><MotionPressable key={e.key} accessibilityRole="button" accessibilityLabel={e.artist}
          onPress={()=>navigation.navigate('HeadlinersTab',{screen:'HeadlinerDetail',params:{headlinerId:e.headlinerId}})} style={{width:86,gap:5}}>
          <ArtistImage imageUrl={e.imageUrl} artist={e.artist} style={{width:86,height:86,borderRadius:17}}/>
          <Text style={[f.muted,{fontSize:11,textAlign:'center'}]} numberOfLines={2}>{e.artist}</Text>
          {ratings[e.key]>0 && <Text style={[f.body,{color:colors.primary,textAlign:'center'}]}>★ {ratings[e.key]}</Text>}
        </MotionPressable>)}
      </ScrollView>}
      <NativeButton primary icon="star-outline" label="Отметить и оценить выступления" onPress={()=>setOpen(true)}/>
    </>}
    <NativeButton label={'Кого ждёшь в '+(data.festival.year+1)+' году?'} onPress={()=>navigation.navigate('MoreTab',{screen:'ArtistWishes'})}/>
    <LiquidDialog variant="sheet" open={open} onClose={()=>setOpen(false)} title="Мои впечатления">
      <Text style={f.muted}>Отметь концерты, на которых побывал. Оценки видны только тебе на этом устройстве.</Text>
      {failed && <Text style={f.body}>Не удалось получить доступ к сохранённым оценкам.</Text>}
      <TextInput accessibilityLabel="Поиск по выступлениям" value={query} onChangeText={setQuery} placeholder="Артист или сцена"
        placeholderTextColor={colors.textSecondary} style={[f.body,f.glass,{padding:12}]}/>
      {ready && !list.length && <Text style={f.muted}>Нет таких выступлений</Text>}
      {ready && list.map(row=>{
        const active=Object.hasOwn(ratings,row.key);
        return <View key={row.key} style={[f.glass,{gap:6,padding:12}]}>
          <MotionPressable accessibilityRole="checkbox" accessibilityState={{checked:active}} onPress={()=>save(row.key,active?undefined:0)}
            style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}>
            <ArtistImage imageUrl={row.imageUrl} artist={row.artist} style={{width:50,height:50,borderRadius:12}}/>
            <View style={{flex:1}}><Text style={f.body}>{row.artist}</Text><Text style={f.muted}>{formatDayMonthLabel(row.date)} · {row.startTime}</Text></View>
            <Ionicons name={active?'checkmark-circle':'ellipse-outline'} color={active?colors.primary:colors.textSecondary} size={23}/>
          </MotionPressable>
          {active && <View style={{flexDirection:'row',justifyContent:'center'}}>{[1,2,3,4,5].map(star=>
            <MotionPressable key={star} accessibilityRole="button" accessibilityLabel={'Оценка '+star+' из 5'}
              accessibilityState={{selected:ratings[row.key]===star}} onPress={()=>save(row.key,ratings[row.key]===star?0:star)}
              style={{padding:10}}>
              <Ionicons name={ratings[row.key]>=star?'star':'star-outline'} size={22} color={colors.primary}/>
            </MotionPressable>)}</View>}
        </View>;
      })}
    </LiquidDialog>
  </View>;
}
