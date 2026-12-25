import { ArtistProgram } from '../components/ArtistProgram';
import React,{useMemo} from 'react';
import {ScrollView,Share,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import { ScreenHeader, ScreenHeaderButton } from '../components/ScreenHeader';
import {ArtistImage} from '../components/ArtistImage';
import {FavoriteBurst} from '../components/FavoriteBurst';
import {YandexMusicLink} from '../components/YandexMusicLink';
import {NativeEmpty} from '../components/festival-native/native-controls';
import {NativeArtistCard} from '../components/festival-native/native-artist-card';
import {NativeArtistExpectation} from '../components/festival-native/native-artist-expectation';
import {useAppData} from '../context/DataContext';
import {useFavorites} from '../hooks/useFavorites';
import {useNow} from '../hooks/useNow';
import {resolveArtistProfile} from '../../shared/artist-identity';
import {getHeadlinerDisplayAlternateNames} from '../utils/headlinerGroups';
import {getArtistGenres} from '../utils/musicGenres';
import {getArtistExpectationYear} from '../utils/artistExpectation';
import {resolveSimilarHeadliners} from '../utils/headlinerHelpers';
import {formatLastFmCount,formatTrackDuration} from '../utils/lastfmFormat';
import {resolveTrackYandexArtist} from '../utils/yandexMusic';
import type {HeadlinersStackParamList,MoreStackParamList} from '../navigation/types';
import {festivalNative as f} from '../theme/native-festival';
import {appFont} from '../theme/typography';
export function HeadlinerDetailScreen({navigation,route}:NativeStackScreenProps<HeadlinersStackParamList|MoreStackParamList,'HeadlinerDetail'>){
 const {data,isInitialLoading}=useAppData(),favorites=useFavorites(),insets=useSafeAreaInsets(),{width}=useWindowDimensions(),now=useNow();
 const artist=useMemo(()=>resolveArtistProfile(data.headliners,route.params.headlinerId),[data.headliners,route.params.headlinerId]);
 if (!artist) return <View style={[f.screen, { paddingTop: insets.top }]}>
   <ScreenHeader title="Артист" back />
   <NativeEmpty loading={isInitialLoading} title={isInitialLoading ? 'Загружаем артиста…' : 'Артист не найден'} />
 </View>;
 const aliases=getHeadlinerDisplayAlternateNames(artist),genres=getArtistGenres(artist),years=[...new Set(artist.years.filter(y=>y<data.festival.year))].sort((a,b)=>b-a),profile=artist.lastfm;
 const similar=profile?.similarArtists.length?resolveSimilarHeadliners(data.headliners,artist.id,profile.similarArtists).slice(0,6):[];
 const mobile = width < 768;
 const titleSize = mobile ? Math.max(50, Math.min(68, width * 0.12)) : Math.max(54, Math.min(100, width * 0.09));
 const yearSize = Math.max(17, Math.min(24, width * 0.036));
 const statSize = Math.max(26, Math.min(38, width * 0.04));
 const rankSize = mobile ? 24 : 27;
 const sectionSize = mobile ? 30 : 32;
 const sectionHeading = [f.sectionTitle, {fontSize: sectionSize, lineHeight: sectionSize * 1.02, letterSpacing: -sectionSize * 0.025}];
 return <View style={f.screen}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:90+insets.bottom}}><View style={{minHeight:width*1.16}}><ArtistImage imageUrl={artist.imageUrl} artist={artist.name} variant="hero" style={StyleSheet.absoluteFill}/><LinearGradient colors={['rgba(10,4,9,.76)','transparent','#260b1d']} locations={[0,.32,1]} style={StyleSheet.absoluteFill}/>
  <View style={{ paddingTop: insets.top }}>
    <ScreenHeader title="" back overlay>
      <FavoriteBurst inHeader label={artist.name} isFavorite={favorites.isArtistFavorite(artist.id)}
        onToggleFavorite={() => favorites.toggleArtistFavorite(artist.id)} />
      <ScreenHeaderButton name="share" label="Поделиться артистом"
        onPress={() => void Share.share({
          title: artist.name,
          message: `${artist.name} — Улетай\nhttps://uletayapp.ru/headliners/${encodeURIComponent(artist.id)}`,
        }).catch(() => {})} />
      <YandexMusicLink artist={artist.name} variant="icon" inHeader />
    </ScreenHeader>
  </View>
  <View style={styles.copy}>
    {aliases.length ? <Text style={styles.alias}>{aliases.join(' · ')}</Text> : null}
    <Text accessibilityRole="header" style={[f.display, {
      fontSize: titleSize, lineHeight: titleSize, letterSpacing: -titleSize * 0.025, textAlign: 'center',
    }]}>{artist.name}</Text>
    {artist.description && artist.description.toLowerCase() !== artist.name.toLowerCase() ? (
      <Text style={[f.muted, {textAlign: 'center', marginTop: 8, fontSize: 14, lineHeight: 21.7}]}>
        {artist.description}
      </Text>
    ) : null}
    {genres.length ? (
      <View style={styles.tags}>
        {genres.map(genre => (
          <View key={genre} style={styles.tag}>
            <Text style={[f.muted, {fontSize: 12, lineHeight: 18.6}]}>{genre}</Text>
          </View>
        ))}
      </View>
    ) : null}
  </View>
 </View>
 <View style={[f.content, {gap: 24, paddingTop: 14, paddingBottom: 0}]}>
   <ArtistProgram artist={artist} now={now}/>
   {years.length ? (
     <View>
       <Text style={[sectionHeading, {color: '#bcabb7', textAlign: 'center', marginBottom: 10}]}>История участия</Text>
       <View style={styles.years}>
         {years.map(year => (
           <Text accessibilityLabel={`Улетай ${year}${year === data.festival.year ? ', в лайн-апе' : ''}`}
             key={year} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
             style={[styles.year, {fontSize: yearSize, lineHeight: yearSize * 1.4, width: (width - 28) / 7,
               color: year === data.festival.year ? '#ffda00' : '#d0c0ca'}]}>
             {year}
           </Text>
         ))}
       </View>
     </View>
   ) : null}
   {profile ? (
     <View style={styles.stats}>
       {[[profile.listeners, 'слушателей'], [profile.playcount, 'прослушиваний']].map(([value, label]) => (
         <View key={String(label)} style={{flex: 1, alignItems: 'center'}}>
           <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
             style={[f.sectionTitle, {fontSize: statSize, lineHeight: statSize * 1.1, fontVariant: ['tabular-nums']}]}>
             {formatLastFmCount(value as number | undefined)}
           </Text>
           <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
             style={[f.muted, {fontSize: 12, lineHeight: 18}]}>{label}</Text>
         </View>
       ))}
     </View>
   ) : null}
   {profile?.topTracks.length ? (
     <View style={{gap: 10}}>
       <Text style={sectionHeading}>Популярные треки</Text>
       {profile.topTracks.slice(0, 6).map((track, index) => (
         <View key={`${index}-${track.name}`} style={[f.glass, styles.track]}>
           <Text style={[f.sectionTitle, {fontSize: rankSize, lineHeight: rankSize, color: '#8c6d83'}]}>
             {String(index + 1).padStart(2, '0')}
           </Text>
           <View style={{flex: 1, gap: 4}}>
             <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}
               style={[f.body, appFont('semiBold'), {fontSize: 15, lineHeight: 21}]}>{track.name}</Text>
             <Text style={[f.muted, {fontSize: 10, lineHeight: 15}]}>
               {formatLastFmCount(track.playcount)} прослушиваний{formatTrackDuration(track.durationSec) ? ` · ${formatTrackDuration(track.durationSec)}` : ''}
             </Text>
           </View>
           <YandexMusicLink artist={resolveTrackYandexArtist(artist, track)} track={track.name} variant="icon" size={44}/>
         </View>
       ))}
     </View>
   ) : null}
   <NativeArtistExpectation key={`${artist.id}:${getArtistExpectationYear(data, now)}`} artistId={artist.id} year={getArtistExpectationYear(data, now)}/>
   {similar.length ? (
     <View style={{gap: 14}}>
       <Text style={sectionHeading}>Похожие артисты</Text>
       <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 12}}>
         {similar.map(item => (
           <NativeArtistCard key={item.id} artist={item} width={(width - 40) / 2}
             saved={favorites.isArtistFavorite(item.id)} onSave={() => favorites.toggleArtistFavorite(item.id)}
             onOpen={() => navigation.push('HeadlinerDetail', {headlinerId: item.id})}/>
         ))}
       </View>
     </View>
   ) : null}
 </View></ScrollView></View>;
}
const styles=StyleSheet.create({
  copy:{flex:1,justifyContent:'flex-end',padding:24,paddingTop:200,alignItems:'center'},
  alias:{...appFont('regular'),fontSize:14,lineHeight:18.2,color:'#c5b3bf',textAlign:'center',marginBottom:3},
  tags:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6,marginTop:12},
  tag:{paddingHorizontal:11,paddingVertical:6,backgroundColor:'rgba(255,255,255,.065)',borderRadius:16},
  years:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center'},
  year:{fontFamily:'FestivalDisplay',fontVariant:['tabular-nums'],minHeight:33,textAlign:'center'},
  stats:{flexDirection:'row',justifyContent:'center',gap:10},
  track:{padding:12,flexDirection:'row',alignItems:'center',gap:13}
});
