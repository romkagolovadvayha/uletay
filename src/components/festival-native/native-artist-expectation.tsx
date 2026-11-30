import React,{useEffect} from 'react';
import {Text,View} from 'react-native';
import {useArtistWishes} from '../../hooks/useArtistWishes';
import {getArtistWishId} from '../../../shared/artist-identity';
import {useCommunityAuth} from '../../context/CommunityAuthContext';
import {getArtistExpectationRating,formatWishVoteCount} from '../../../shared/artist-wishes';
import {festivalNative as f} from '../../theme/native-festival';
import {FavoriteBurst} from '../FavoriteBurst';
import {NativeButton} from './native-controls';
export function NativeArtistExpectation({artistId,year}:{artistId:string;year:number}){
 const auth=useCommunityAuth(),id=getArtistWishId(artistId);
 const {feed,mine,error,authRequired,focused,refresh,toggle}=useArtistWishes(year);
 const rating=feed?getArtistExpectationRating(feed,id):null,voted=mine.has(id),refreshSession=auth.refresh;
 useEffect(()=>{if(authRequired&&focused)void refreshSession();},[authRequired,focused,refreshSession]);
 const vote=()=>{if(auth.requireLogin())toggle(id);};
 return <View style={[f.glass,{padding:19,gap:17}]}><Text style={[f.sectionTitle,{fontSize:25,textAlign:'center'}]}>Ждут на Улетай</Text>{rating?<View style={{flexDirection:'row',justifyContent:'space-around'}}><View style={{alignItems:'center'}}><Text style={[f.display,{fontSize:38,color:'#ffda00'}]}>{rating.support.toLocaleString('ru')}</Text><Text style={f.muted}>{formatWishVoteCount(rating.support).replace(/^[\d\s\u00a0]+/,'')}</Text></View><View style={{alignItems:'center'}}><Text style={[f.display,{fontSize:38}]}>{rating.rank?`№ ${rating.rank}`:'—'}</Text><Text numberOfLines={1} style={[f.muted,{fontSize:10}]}>{rating.rank?'среди ожидаемых':'пока без голосов'}</Text></View></View>:null}<View style={{backgroundColor:'rgba(255,218,0,.09)',borderRadius:24}}><FavoriteBurst actionLabel={voted?'Снять голос за артиста':'Голосовать за артиста'} isFavorite={voted} canToggle={auth.requireLogin} onToggleFavorite={()=>void vote()} caption={voted?'Я жду!':'Хочу увидеть'} label="Голос за артиста"/></View>{error?<><Text style={f.muted}>{error}</Text><NativeButton label="Повторить" onPress={()=>void refresh()}/></>:null}</View>;
}
