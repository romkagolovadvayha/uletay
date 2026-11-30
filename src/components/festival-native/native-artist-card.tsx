import React,{memo} from 'react';
import {StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {ArtistImage} from '../ArtistImage';
import {FavoriteBurst} from '../FavoriteBurst';
import {MotionPressable} from '../MotionPressable';
import type {Headliner} from '../../types';
import {getHeadlinerDisplayAlternateNames} from '../../utils/headlinerGroups';
import {getArtistGenres} from '../../utils/musicGenres';
import {appFont} from '../../theme/typography';
export const NativeArtistCard=memo(function NativeArtistCard({artist,width,saved,onSave,onOpen,home=false}:{artist:Headliner;width:number;saved:boolean;onSave:()=>void;onOpen:()=>void;home?:boolean}){
  const {width:viewport}=useWindowDimensions(),compact=viewport<=1100,homeNameSize=compact?27:Math.max(24,Math.min(38,viewport*.03));
  const alternate=getHeadlinerDisplayAlternateNames(artist).join(' · '),genres=getArtistGenres(artist);
  return <View style={{width,aspectRatio:home?(viewport<768?1/1.12:1/1.06):.88,overflow:'visible'}}><MotionPressable accessibilityRole="button" accessibilityLabel={`Артист ${artist.name}`} onPress={onOpen} style={[styles.card,home&&{borderRadius:viewport<768?18:22}]}><ArtistImage imageUrl={artist.imageUrl} artist={artist.name} variant="card" style={StyleSheet.absoluteFill}/><LinearGradient colors={['transparent','rgba(14,4,11,.2)','rgba(14,4,11,.96)']} locations={[0,.42,1]} style={StyleSheet.absoluteFill}/><View style={[styles.caption,home&&{bottom:compact?14:18,left:compact?12:18,right:compact?12:18,gap:6}]}>{alternate&&!home?<Text numberOfLines={1} style={styles.alternate}>{alternate}</Text>:null}<Text numberOfLines={home?3:2} style={[styles.name,home&&{fontSize:homeNameSize,lineHeight:homeNameSize*1.02,letterSpacing:-homeNameSize*.025}]}>{artist.name}</Text>{genres.length?<Text numberOfLines={home?2:1} style={[styles.genres,home&&{fontSize:compact?12:13,lineHeight:(compact?12:13)*1.4}]}>{genres.slice(0,home?1:2).join(' · ')}</Text>:null}</View></MotionPressable><View style={[styles.heart,home&&{top:viewport<768?8:12,right:viewport<768?8:12}]}><FavoriteBurst unclipped isFavorite={saved} onToggleFavorite={onSave} label={artist.name} size={23}/></View></View>;
});
const styles=StyleSheet.create({card:{flex:1,borderRadius:18,borderCurve:'continuous',overflow:'hidden',backgroundColor:'#291321'},caption:{position:'absolute',bottom:13,left:12,right:10,gap:2},name:{fontFamily:'FestivalDisplay',fontSize:23,lineHeight:24,textTransform:'uppercase',color:'#fff'},alternate:{...appFont('medium'),fontSize:10,lineHeight:13,color:'#d8cbd3'},genres:{...appFont('regular'),fontSize:9,lineHeight:13,color:'#b9aab4'},heart:{position:'absolute',top:5,right:5,borderRadius:22,backgroundColor:'rgba(13,5,11,.25)',overflow:'visible'}});
