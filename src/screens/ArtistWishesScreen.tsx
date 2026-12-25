import { pillStyles } from '../theme/pillStyles';
import React,{memo,useDeferredValue,useEffect,useMemo,useState} from 'react';
import { ScreenHeader } from '../components/ScreenHeader';
import {Text,View,useWindowDimensions} from 'react-native';
import Animated,{LinearTransition,useReducedMotion} from 'react-native-reanimated';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAppData} from '../context/DataContext';
import {useCommunityAuth} from '../context/CommunityAuthContext';
import {useArtistWishes} from '../hooks/useArtistWishes';
import {NativeIconButton,NativeSearch,NativeButton,NativeEmpty} from '../components/festival-native/native-controls';
import {ArtistImage} from '../components/ArtistImage';
import {MotionPressable} from '../components/MotionPressable';
import {FavoriteBurst} from '../components/FavoriteBurst';
import {festivalNative as f} from '../theme/native-festival';
import {sortWishArtists,normalizeWishArtistName,formatWishVoteCount,type WishArtist} from '../../shared/artist-wishes';
import type {MoreStackParamList} from '../navigation/types';
const WishRow=memo(function WishRow({artist,max,voted,canVote,onVote,onOpen}:{artist:WishArtist;max:number;voted:boolean;canVote:()=>boolean;onVote:()=>void;onOpen?:()=>void}){
 const compact = useWindowDimensions().width <= 400;
 const nameSize = compact ? 20 : 22;
 return <View style={{minHeight:72,marginBottom:7,overflow:'visible'}}><View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:`${Math.max(0,Math.min(1,artist.support/max))*100}%`,backgroundColor:voted?'rgba(255,218,0,.12)':'rgba(255,255,255,.045)',borderRadius:14}}/><View style={{flexDirection:'row',alignItems:'center',gap:11,padding:10}}><MotionPressable accessibilityRole={onOpen?'button':undefined} accessibilityLabel={`Открыть артиста ${artist.name}`} onPress={onOpen} disabled={!onOpen} style={{flex:1,flexDirection:'row',alignItems:'center',gap:11}}><ArtistImage imageUrl={artist.imageUrl} artist={artist.name} style={{width:44,height:44,borderRadius:12}}/><View style={{flex:1,gap:4}}><Text style={[f.sectionTitle,{color:'#f5eef3',fontSize:nameSize,lineHeight:Math.ceil(nameSize*1.05),letterSpacing:-.025*nameSize}]}>{artist.name}</Text><View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}><Text style={[f.muted,{fontSize:compact?11:12,lineHeight:16}]}>{formatWishVoteCount(artist.support)}</Text>{artist.confirmed?<View style={{flexDirection:'row',alignItems:'center',gap:3}}><Ionicons name="checkmark-circle" size={11} color="#68d991"/><Text style={[f.muted,{fontSize:10,lineHeight:14,color:'#68d991'}]}>В лайн-апе</Text></View>:null}</View></View></MotionPressable><FavoriteBurst actionLabel={`${voted?'Снять голос за':'Голосовать за'} ${artist.name}`} isFavorite={voted} canToggle={canVote} label={`Голос за ${artist.name}`} onToggleFavorite={onVote} size={22}/></View></View>;
});
export function ArtistWishesScreen({navigation}:NativeStackScreenProps<MoreStackParamList,'ArtistWishes'>){
 const reduced=useReducedMotion(),{data}=useAppData(),auth=useCommunityAuth(),insets=useSafeAreaInsets();
 const {feed,mine,error,authRequired,focused,refresh:load,toggle}=useArtistWishes(data.festival.year);
 const [query,setQuery]=useState(''),needle=useDeferredValue(query),[search,setSearch]=useState(false),[onlyMine,setOnlyMine]=useState(false);
 const refreshSession=auth.refresh;
 useEffect(()=>{if(authRequired&&focused)void refreshSession();},[authRequired,focused,refreshSession]);
 const rows=useMemo(()=>{const key=normalizeWishArtistName(needle);return sortWishArtists(feed?.artists||[]).filter(artist=>(!onlyMine||mine.has(artist.id))&&[artist.name,...(artist.aliases||[])].some(name=>normalizeWishArtistName(name).includes(key)));},[feed,needle,onlyMine,mine]);
 const ids=useMemo(()=>new Set(data.headliners.map(item=>item.id)),[data.headliners]),max=Math.max(1,...(feed?.artists.map(artist=>artist.support)||[]));
 const vote=(id:string)=>{if(auth.requireLogin())toggle(id);};
 return <SafeAreaView edges={['top']} style={f.screen}><ScreenHeader back title="Кого ждёте?"><NativeButton style={[pillStyles.tab, onlyMine && pillStyles.selected]} labelStyle={[pillStyles.label, onlyMine && pillStyles.selectedLabel]} label={`Мои${mine.size?' · '+mine.size:''}`} primary={onlyMine} onPress={()=>{if(auth.requireLogin())setOnlyMine(!onlyMine);}}/><NativeIconButton name={search?'close':'search-outline'} label={search?'Закрыть поиск':'Поиск артистов'} onPress={()=>{setSearch(!search);if(search)setQuery('');}}/></ScreenHeader><NativeSearch open={search} value={query} onChange={setQuery} onClose={()=>{setSearch(false);setQuery('');}} placeholder="Кого хочешь услышать?"/>{error?<View style={{paddingHorizontal:14,paddingBottom:10}}><Text accessibilityRole="alert" style={[f.muted,{color:'#ffc0d2'}]}>{error}</Text><NativeButton label="Повторить" onPress={()=>void load()}/></View>:null}<Animated.FlatList itemLayoutAnimation={reduced?undefined:LinearTransition.duration(280)} data={rows} keyExtractor={item=>item.id} contentContainerStyle={[f.content,{paddingTop:3,paddingBottom:84+insets.bottom}]} initialNumToRender={12} maxToRenderPerBatch={10} windowSize={7} removeClippedSubviews={false} showsVerticalScrollIndicator={false} renderItem={({item})=><WishRow artist={item} max={max} voted={mine.has(item.id)} canVote={auth.requireLogin} onVote={()=>void vote(item.id)} onOpen={ids.has(item.id)?()=>navigation.navigate('HeadlinerDetail',{headlinerId:item.id}):undefined}/>} ListEmptyComponent={<NativeEmpty title={!feed&&!error?'Загружаем пожелания':onlyMine?'Пока нет голосов':'Артист не найден'} loading={!feed&&!error} description={onlyMine?'Поддержи любимых артистов.':'Попробуй другое написание имени.'}/>}/></SafeAreaView>;
}
