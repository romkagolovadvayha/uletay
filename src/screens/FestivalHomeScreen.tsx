import React,{useEffect,useMemo,useState} from 'react';
import {FlatList,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useIsFocused,useLinkTo} from '@react-navigation/native';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {Ionicons} from '@expo/vector-icons';
import {useAppData} from '../context/DataContext';
import {useFavorites} from '../hooks/useFavorites';
import {useNow} from '../hooks/useNow';
import {useIsTablet} from '../hooks/useIsTablet';
import {NativeArtistCard} from '../components/festival-native/native-artist-card';
import {NativeHeroVideo as HeroVideo} from '../components/festival-native/native-hero-video';
import {NativeButton,NativeIconButton} from '../components/festival-native/native-controls';
import {LiquidDialog} from '../components/LiquidDialog';
import {MotionPressable} from '../components/MotionPressable';
import {apiFetch} from '../api/apiFetch';
import {readNotificationInbox,subscribeNotificationInbox} from '../utils/notificationInbox';
import {readNotificationEntries,type FestivalNotification} from '../../shared/notification-feed';
import {formatTemperature,isFestivalWeather,weatherDescription,type FestivalWeather} from '../../shared/festival-weather';
import {isFestivalOngoing,isFestivalFinished,parseDateTime} from '../utils/scheduleHelpers';
import {buildFestivalHomeModel} from './festivalHomeModel';
import type {RootTabParamList} from '../navigation/types';
import {festivalNative as f,NATIVE_NAV_HEIGHT} from '../theme/native-festival';
import {appFont} from '../theme/typography';
import {CountdownTimer} from '../components/CountdownTimer';
import {getHomeHeroEyebrow,getHomeHeroTitleSize,getHomeHeroMinHeight,getHomeFeaturedLayout,homeHero} from '../theme/homeHero';
function HeroAction({onAction}:{onAction:(ongoing:boolean)=>void}){
  const {data}=useAppData(),now=useNow(1000),festival=data.festival;
  const ongoing=isFestivalOngoing(festival.startDate,festival.endDate,now)&&!isFestivalFinished(festival.startDate,festival.endDate,data.schedule,now);
  return <View style={styles.action}><NativeButton label={ongoing?'Расписание выступлений':'Кто приедет?'} primary onPress={()=>onAction(ongoing)} style={styles.actionButton} labelStyle={styles.actionLabel}/></View>;
}
export function FestivalHomeScreen({navigation}:{navigation:BottomTabNavigationProp<RootTabParamList,'HomeTab'>}){
  const {data}=useAppData(),favorites=useFavorites(),focused=useIsFocused(),linkTo=useLinkTo(),insets=useSafeAreaInsets(),window=useWindowDimensions();
  const [viewport,setViewport]=useState<{width:number;height:number}|null>(null),{width,height}=viewport||window;
  const isTablet=useIsTablet(),mobile=!isTablet,navHeight=isTablet?0:NATIVE_NAV_HEIGHT,titleSize=getHomeHeroTitleSize(width,mobile?Math.min(window.width,window.height):window.width);
  const heroMinHeight=getHomeHeroMinHeight(titleSize,mobile,insets.top,insets.bottom,navHeight),featured=getHomeFeaturedLayout(window.width,width,mobile),featuredTitleSize=Math.max(30,Math.min(44,window.width*.04));
  const festivalStart=useMemo(()=>parseDateTime(data.festival.startDate,'12:00'),[data.festival.startDate]);
  const model=useMemo(()=>buildFestivalHomeModel(data),[data]),artists=model.artists.map(item=>data.headliners.find(artist=>artist.id===item.id)!).filter(Boolean);
  const [weather,setWeather]=useState<FestivalWeather|null>(null),[weatherOpen,setWeatherOpen]=useState(false),[weatherError,setWeatherError]=useState(false);
  const [remote,setRemote]=useState<FestivalNotification[]>([]),[local,setLocal]=useState<FestivalNotification[]>([]),[notifications,setNotifications]=useState(false),[heroVisible,setHeroVisible]=useState(true);
  useEffect(()=>{let alive=true;void readNotificationInbox().then(rows=>{if(alive)setLocal(rows);});const sub=subscribeNotificationInbox(setLocal);return()=>{alive=false;sub();};},[]);
  useEffect(()=>{if(!focused)return;const controller=new AbortController();const load=()=>{void apiFetch('/weather',{signal:controller.signal}).then(r=>r.json()).then(value=>{if(!controller.signal.aborted){if(isFestivalWeather(value)){setWeather(value);setWeatherError(false);}else setWeatherError(true);}}).catch(()=>{if(!controller.signal.aborted)setWeatherError(true);});void apiFetch('/notifications',{signal:controller.signal}).then(r=>r.json()).then(value=>{if(!controller.signal.aborted)setRemote(readNotificationEntries(value.items));}).catch(()=>{});};load();const timer=setInterval(load,300000);return()=>{controller.abort();clearInterval(timer);};},[focused]);
  const rows=useMemo(()=>[...new Map([...remote,...local].map(row=>[row.id,row])).values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),[remote,local]);
  const kind=weather?weatherDescription(weather.code,weather.isDay):null;
  const icon=kind?.kind==='clear'?'sunny':kind?.kind==='snow'?'snow':kind?.kind==='thunder'?'thunderstorm':['rain','drizzle','sleet'].includes(kind?.kind||'')?'rainy':'cloudy';
  const openLineup=(search=false)=>navigation.navigate('HeadlinersTab',{screen:'HeadlinersMain',params:{year:String(data.festival.year),search:search?true:undefined}});
  return <View style={f.screen} onLayout={({nativeEvent:{layout}})=>{if(layout.width>0&&layout.height>0)setViewport(current=>current?.width===layout.width&&current.height===layout.height?current:{width:layout.width,height:layout.height});}}><FlatList key={featured.columns} data={artists} keyExtractor={item=>item.id} numColumns={featured.columns} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:navHeight+insets.bottom+24}} columnWrapperStyle={{gap:featured.gap,paddingHorizontal:featured.inset,marginBottom:featured.gap}} removeClippedSubviews={false} onScroll={e=>{const visible=e.nativeEvent.contentOffset.y<height;if(visible!==heroVisible)setHeroVisible(visible);}} scrollEventThrottle={200} ListHeaderComponent={<><View style={{height,minHeight:heroMinHeight}}><HeroVideo focused={focused} visible={heroVisible}/><LinearGradient colors={homeHero.overlay} locations={[0,.45,1]} style={StyleSheet.absoluteFill}/><View style={[styles.top,{paddingTop:insets.top+(mobile?16:18),paddingBottom:mobile?16:18,paddingHorizontal:mobile?16:22}]}><MotionPressable accessibilityRole="button" accessibilityLabel={weather?`Погода: ${formatTemperature(weather.temperature)}, ${kind?.label}`:'Погода на фестивале'} onPress={()=>setWeatherOpen(true)} style={[styles.weather,!mobile&&{minHeight:46}]}><Text style={[styles.temperature,!mobile&&{fontSize:36,lineHeight:38,letterSpacing:-2.16}]}>{weather?formatTemperature(weather.temperature):'—°'}</Text><Ionicons name={icon} size={30} color={icon==='sunny'?'#ffda00':'#dde7f3'}/></MotionPressable><View style={{flexDirection:'row',gap:7}}><NativeIconButton name="notifications-outline" label="Уведомления" style={!mobile&&{width:46,height:46}} onPress={()=>setNotifications(true)}/><NativeIconButton name="search-outline" label="Поиск артистов" style={!mobile&&{width:46,height:46}} onPress={()=>openLineup(true)}/></View></View><View style={[styles.heroCopy,{paddingHorizontal:mobile?homeHero.copy.horizontal:homeHero.copy.desktopHorizontal,paddingTop:mobile?homeHero.copy.top:homeHero.copy.desktopTop,paddingBottom:(mobile?homeHero.copy.bottom:homeHero.copy.desktopBottom)+navHeight+insets.bottom}]}><Text style={styles.location}>{getHomeHeroEyebrow(data.festival)}</Text><View accessible accessibilityRole="header" accessibilityLabel={`Увидимся на Улетай ${data.festival.year}`} style={[styles.titleGroup,{width:mobile?width:'100%'}]}>{['Увидимся на',`Улетай ${data.festival.year}`].map(line=><Text key={line} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.title,{fontSize:titleSize,lineHeight:titleSize*homeHero.title.lineHeight,letterSpacing:titleSize*homeHero.title.letterSpacing}]}>{line}</Text>)}</View><View style={styles.countdown}><CountdownTimer targetDate={festivalStart} festivalStartDate={data.festival.startDate} festivalEndDate={data.festival.endDate} performances={model.schedule} appearance="hero" showLiveBadge={false}/></View><HeroAction onAction={ongoing=>ongoing?navigation.navigate('ScheduleTab',{screen:'ScheduleMain'}):openLineup()}/></View></View><View style={[f.header,{paddingHorizontal:featured.inset,paddingTop:mobile?24:28,paddingBottom:mobile?14:22,gap:mobile?10:16}]}><View style={{flex:1}}><Text style={[f.eyebrow,styles.featuredEyebrow]}>{model.hasCurrent?'Участники фестиваля':`Участники фестиваля · ${model.lineupYear}`}</Text><Text accessibilityRole="header" style={[f.display,{fontSize:featuredTitleSize,lineHeight:featuredTitleSize*1.02,letterSpacing:-featuredTitleSize*.025}]}>Хедлайнеры</Text></View><NativeButton label="Все артисты" style={styles.featuredButton} labelStyle={styles.featuredButtonLabel} onPress={()=>navigation.navigate('HeadlinersTab',{screen:'HeadlinersMain',params:{year:String(model.lineupYear)}})}/></View></>} renderItem={({item})=><NativeArtistCard home artist={item} width={featured.cardWidth} saved={favorites.isArtistFavorite(item.id)} onSave={()=>favorites.toggleArtistFavorite(item.id)} onOpen={()=>navigation.navigate('HeadlinersTab',{screen:'HeadlinerDetail',params:{headlinerId:item.id}})}/>}/>
    <LiquidDialog variant="sheet" open={weatherOpen} onClose={()=>setWeatherOpen(false)} title="Погода на фестивале"><Text style={f.body}>{weather?`${kind?.label}, ${formatTemperature(weather.temperature)}. Ощущается как ${formatTemperature(weather.feelsLike)}. Ветер ${weather.wind} м/с.`:weatherError?'Погода пока недоступна. Попробуй позже.':'Получаем прогноз…'}</Text>{weather?<Text style={f.muted}>{weather.stale?'Последние доступные данные · ':''}{new Date(weather.observedAt).toLocaleString('ru-RU')}</Text>:null}</LiquidDialog>
    <LiquidDialog variant="sheet" open={notifications} onClose={()=>setNotifications(false)} title="Уведомления">{rows.length?rows.map(row=><MotionPressable accessibilityRole="button" key={row.id} onPress={()=>{setNotifications(false);linkTo(row.url);}} style={[f.glass,{padding:16,gap:6}]}><Text style={[f.body,appFont('bold')]}>{row.title}</Text><Text style={f.muted}>{row.body}</Text><Text style={[f.muted,{fontSize:10}]}>{new Date(row.createdAt).toLocaleDateString('ru-RU')}</Text></MotionPressable>):<Text style={f.muted}>Здесь будут новости фестиваля и объявления артистов.</Text>}</LiquidDialog>
  </View>;
}
const styles=StyleSheet.create({
  top:{paddingBottom:16,paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  weather:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingRight:4},
  temperature:{...appFont('bold'),color:'#fff',fontSize:34,lineHeight:36,letterSpacing:-2.04},
  heroCopy:{flex:1,justifyContent:'space-evenly',alignItems:'center'},
  location:{...appFont('bold'),...homeHero.textShadow,includeFontPadding:false,textAlign:'center',color:'#ffda00',fontSize:homeHero.eyebrow.size,lineHeight:homeHero.eyebrow.lineHeight,letterSpacing:homeHero.eyebrow.letterSpacing,textTransform:'uppercase'},
  titleGroup:{marginTop:homeHero.title.top},
  title:{...homeHero.textShadow,includeFontPadding:false,fontFamily:'FestivalDisplay',textTransform:'uppercase',textAlign:'center',color:'#fff',width:'100%'},
  countdown:{width:'100%',maxWidth:homeHero.countdown.maxWidth,marginTop:homeHero.countdown.top},
  action:{alignItems:'center',marginTop:homeHero.action.top},
  actionButton:{minHeight:homeHero.action.height,paddingVertical:10,paddingHorizontal:20,borderRadius:999,borderWidth:1,borderColor:'#ffda00'},
  actionLabel:{includeFontPadding:false,fontSize:homeHero.action.labelSize,lineHeight:homeHero.action.labelLineHeight},
  featuredEyebrow:{fontSize:13,lineHeight:20.15,letterSpacing:1.56},
  featuredButton:{minHeight:44,paddingHorizontal:20,paddingVertical:10,borderRadius:999,borderWidth:1,borderColor:'rgba(255,255,255,.17)',backgroundColor:'rgba(10,5,9,.26)'},
  featuredButtonLabel:{includeFontPadding:false,fontSize:14,lineHeight:21.7},
});
