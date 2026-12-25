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
export const NativeArtistCard=memo(function NativeArtistCard({artist,width,saved,onSave,onOpen,subtitle,home=false}:{artist:Headliner;width:number;saved:boolean;onSave:()=>void;onOpen:()=>void;subtitle?:string;home?:boolean}){

  const { width: viewport } = useWindowDimensions();
  const compact = viewport <= 1100;
  const nameSize = compact ? 27 : Math.max(24, Math.min(38, viewport * 0.03));
  const genreSize = compact ? 12 : 13;
  const alternate = getHeadlinerDisplayAlternateNames(artist).join(' · ');
  const genres = getArtistGenres(artist);
  const showAlias = !!alternate && !home;
  const genreLabel = subtitle || genres.slice(0, home ? 1 : 2).join(' · ');
  return (
    <View style={{width, aspectRatio: home ? (viewport < 768 ? 1 / 1.12 : 1 / 1.06) : 0.88, overflow: 'visible'}}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={`Артист ${artist.name}`} onPress={onOpen}
        style={[styles.card, home && { borderRadius: viewport < 768 ? 18 : 22 }]}>
        <ArtistImage imageUrl={artist.imageUrl} artist={artist.name} variant="card" style={StyleSheet.absoluteFill}/>
        <LinearGradient colors={['transparent','rgba(14,4,11,.2)','rgba(14,4,11,.96)']} locations={[0,.42,1]} style={StyleSheet.absoluteFill}/>
        <View style={[styles.caption, home && { bottom: compact ? 14 : 18, left: compact ? 12 : 18, right: compact ? 12 : 18, gap: 6 }]}>
          {showAlias ? (
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.alternate}>{alternate}</Text>
          ) : null}
          <Text numberOfLines={showAlias && width < 165 ? 2 : 3} adjustsFontSizeToFit minimumFontScale={0.7}
            style={[styles.name, {fontSize: nameSize, lineHeight: nameSize * 1.02, letterSpacing: -nameSize * 0.025}]}>
            {artist.name}
          </Text>
          {genreLabel ? (
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}
              style={[styles.genres, {fontSize: genreSize, lineHeight: genreSize * 1.4}]}>
              {genreLabel}
            </Text>
          ) : null}
        </View>
      </MotionPressable>
      <View style={[styles.heart, home && {top: viewport < 768 ? 8 : 12, right: viewport < 768 ? 8 : 12}]}>
        <FavoriteBurst unclipped isFavorite={saved} onToggleFavorite={onSave} label={artist.name} size={23}/>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {flex: 1, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#291321'},
  caption: {position: 'absolute', bottom: 13, left: 12, right: 10, gap: 2},
  name: {fontFamily: 'FestivalDisplay', textTransform: 'uppercase', color: '#fff'},
  alternate: {...appFont('regular'), fontSize: 14, lineHeight: 18.2, color: '#d8cbd3'},
  genres: {...appFont('regular'), color: '#b9aab4'},
  heart: {position: 'absolute', top: 5, right: 5, borderRadius: 22, backgroundColor: 'rgba(13,5,11,.25)', overflow: 'visible'},
});
