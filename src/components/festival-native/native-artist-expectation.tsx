import React,{useEffect} from 'react';
import {Text,View,useWindowDimensions} from 'react-native';
import {useArtistWishes} from '../../hooks/useArtistWishes';
import {getArtistWishId} from '../../../shared/artist-identity';
import {useCommunityAuth} from '../../context/CommunityAuthContext';
import {getArtistExpectationRating,formatWishVoteCount} from '../../../shared/artist-wishes';
import {festivalNative as f} from '../../theme/native-festival';
import {FavoriteBurst} from '../FavoriteBurst';
import {NativeButton} from './native-controls';
export function NativeArtistExpectation({artistId,year}:{artistId:string;year:number}){
 const titleSize = useWindowDimensions().width < 768 ? 28 : 30;
 const auth=useCommunityAuth(),id=getArtistWishId(artistId);
 const {feed,mine,error,authRequired,focused,refresh,toggle}=useArtistWishes(year);
 const rating=feed?getArtistExpectationRating(feed,id):null,voted=mine.has(id),refreshSession=auth.refresh;
 useEffect(()=>{if(authRequired&&focused)void refreshSession();},[authRequired,focused,refreshSession]);
 const vote=()=>{if(auth.requireLogin())toggle(id);};
 const caption = [f.muted, { fontSize: 12, lineHeight: 18 }];
 return (
   <View style={[f.glass, {padding: 19, gap: 17}]}>
     <Text style={[f.sectionTitle, {
       fontSize: titleSize, lineHeight: titleSize * 1.02, letterSpacing: -titleSize * 0.025, textAlign: 'center',
     }]}>Ждут на Улетай</Text>
     {rating ? (
       <View style={{flexDirection: 'row', justifyContent: 'space-around'}}>
         <View style={{alignItems: 'center', flexShrink: 1, minWidth: 0}}>
           <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
             style={[f.display, {fontSize: 38, lineHeight: 38, color: '#ffda00'}]}>
             {rating.support.toLocaleString('ru')}
           </Text>
           <Text style={caption}>{formatWishVoteCount(rating.support).replace(/^[\d\s\u00a0]+/,'')}</Text>
         </View>
         <View style={{alignItems: 'center', flexShrink: 1, minWidth: 0}}>
           <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
             style={[f.display, {fontSize: 30, lineHeight: 30}]}>
             {rating.rank ? `№ ${rating.rank}` : '—'}
           </Text>
           <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={caption}>
             {rating.rank ? 'среди ожидаемых' : 'пока без голосов'}
           </Text>
         </View>
       </View>
     ) : null}
     <View style={{backgroundColor: 'rgba(255,218,0,.09)', borderRadius: 24}}>
       <FavoriteBurst actionLabel={voted ? 'Снять голос за артиста' : 'Голосовать за артиста'} isFavorite={voted}
         canToggle={auth.requireLogin} onToggleFavorite={() => void vote()}
         caption={voted ? 'Я жду!' : 'Хочу увидеть'} label="Голос за артиста"/>
     </View>
     {error ? (
       <>
         <Text style={caption}>{error}</Text>
         <NativeButton label="Повторить" onPress={() => void refresh()}/>
       </>
     ) : null}
   </View>
 );
}
