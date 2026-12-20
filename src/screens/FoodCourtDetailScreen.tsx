import React from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { FavoriteBurst } from '../components/FavoriteBurst';
import { FoodCourtReviews } from '../components/FoodCourtReviews';
import { NativeIconButton, NativeEmpty } from '../components/festival-native/native-controls';
import { festivalNative as f } from '../theme/native-festival';
import { appFont } from '../theme/typography';
import { getRemoteImageSource } from '../utils/imageSource';
import { splitFoodCourtMenuTitle } from '../utils/foodCourtHelpers';
import { MENU_NOTICE } from '../../shared/public-facts';
import type { MoreStackParamList } from '../navigation/types';

export function FoodCourtDetailScreen({ navigation, route }: NativeStackScreenProps<MoreStackParamList, 'FoodCourtDetail'>) {
  const { data } = useAppData(), favorites = useFavorites(), insets = useSafeAreaInsets(), { width } = useWindowDimensions();
  const vendor = data.foodcourt.find(item => item.id === route.params.vendorId);
  const back = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('FoodCourtMain');
  if (!vendor) return <View style={[f.screen, { paddingTop: insets.top }]}><NativeIconButton name="arrow-back" label="Назад к фудкорту" onPress={back} /><NativeEmpty title="Заведение не найдено" /></View>;
  return <View style={f.screen}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: f.content.paddingBottom + insets.bottom }}>
    <View style={vendor.imageUrl ? { minHeight: Math.min(560, width * 1.16), backgroundColor: vendor.imageTint } : undefined}>
      {vendor.imageUrl ? <><Image source={getRemoteImageSource(vendor.imageUrl)} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /><LinearGradient colors={['rgba(10,4,9,.2)', 'rgba(10,4,9,.05)', '#260b1d']} locations={[0, .32, 1]} style={StyleSheet.absoluteFill} /></> : null}
      <View style={[styles.toolbar, { paddingTop: insets.top + 10 }]}><NativeIconButton name="arrow-back" label="Назад к фудкорту" onPress={back} /><View style={styles.favorite}><FavoriteBurst label={vendor.name} isFavorite={favorites.isFoodFavorite(vendor.id)} onToggleFavorite={() => favorites.toggleFoodFavorite(vendor.id)} /></View></View>
      <View style={[styles.copy, !vendor.imageUrl && { paddingTop: 36 }]}><Text accessibilityRole="header" style={[f.display, { fontSize: Math.min(50, width * .115), lineHeight: Math.min(54, width * .125), textAlign: 'center' }]}>{vendor.name}</Text><Text style={[f.muted, { textAlign: 'center', marginTop: 10, fontSize: 14, lineHeight: 21 }]}>{vendor.description}</Text></View>
    </View>
    <View style={[f.content, { paddingBottom: 0, maxWidth: 900, width: '100%', alignSelf: 'center' }]}>
      <FoodCourtReviews key={vendor.id} vendorId={vendor.id} name={vendor.name} />
      <View style={{ gap: 22, paddingTop: 8 }}>
        {vendor.menu?.length ? <Text style={f.muted}>{MENU_NOTICE}</Text> : null}
        {vendor.menu?.length ? vendor.menu.map((section, index) => {
          const heading = splitFoodCourtMenuTitle(section.title);
          return <View key={index} style={{ gap: 10 }}>
          <View style={{ gap: 4 }}><Text accessibilityRole="header" style={[f.sectionTitle, { fontSize: 23, lineHeight: 27 }]}>{heading.title}</Text>{heading.subtitle ? <Text style={f.muted}>{heading.subtitle}</Text> : null}</View>
          {section.items.map((item, itemIndex) => <View key={itemIndex} style={styles.menuRow}><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={[f.body, appFont('semiBold')]}>{item.name}</Text>{item.description ? <Text style={f.muted}>{item.description}</Text> : null}{item.portion ? <Text style={f.muted}>{item.portion}</Text> : null}</View>{item.price ? <Text style={[f.body, appFont('semiBold'), { flexShrink: 0, maxWidth: '35%' }]}>{item.price}</Text> : null}</View>)}
        </View>; }) : <Text style={f.muted}>Меню скоро появится.</Text>}
      </View>
    </View>
  </ScrollView></View>;
}
const styles = StyleSheet.create({
  toolbar: { paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  favorite: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(10,5,9,.3)', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, justifyContent: 'flex-end', padding: 24, paddingTop: 160, paddingBottom: 10, alignItems: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,.12)' },
});
