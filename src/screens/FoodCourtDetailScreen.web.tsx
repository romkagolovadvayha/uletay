import React from 'react';
import { MENU_NOTICE } from '../../shared/public-facts';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../navigation/types';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import { getRemoteImageSource } from '../utils/imageSource';
import { splitFoodCourtMenuTitle } from '../utils/foodCourtHelpers';
import { FavoriteBurst } from '../components/FavoriteBurst';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { FoodCourtReviews } from '../components/FoodCourtReviews';

export function FoodCourtDetailScreen({ navigation, route }: NativeStackScreenProps<MoreStackParamList, 'FoodCourtDetail'>) {
  const { data } = useAppData(), favorites = useFavorites();
  const vendor = data.foodcourt.find(item => item.id === route.params.vendorId);
  const back = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('FoodCourtMain');
  if (!vendor) return <section className="fest-screen"><div className="fest-inner fest-empty"><h1>Заведение не найдено</h1><button className="fest-button" onClick={back}>Назад к фудкорту</button></div></section>;
  return <section className="fest-screen fest-artist-profile fest-food-profile" aria-label={vendor.name}><div className="fest-home-layout">
    <div className="fest-detail-hero" data-has-image={!!vendor.imageUrl} style={{ backgroundColor: vendor.imageTint }}>
      {vendor.imageUrl ? <div className="fest-artist-image"><Image source={getRemoteImageSource(vendor.imageUrl)} contentFit="cover" style={{ width: '100%', height: '100%' }} accessible={false} alt="" /></div> : null}
      <div className="fest-hero-top"><button type="button" className="fest-icon" aria-label="Назад к фудкорту" onClick={back}><FestivalIcon name="back" /></button><FavoriteBurst label={vendor.name} isFavorite={favorites.isFoodFavorite(vendor.id)} onToggleFavorite={() => favorites.toggleFoodFavorite(vendor.id)} /></div>
      <div className="fest-detail-copy"><h1>{vendor.name}</h1><p>{vendor.description}</p></div>
    </div>
    <div className="fest-inner fest-detail-content">
      <FoodCourtReviews key={vendor.id} vendorId={vendor.id} name={vendor.name} />
      <section className="fest-food-menu" aria-label="Меню заведения">
        {vendor.menu?.length ? <p className="fest-muted">{MENU_NOTICE}</p> : null}
        {vendor.menu?.length ? vendor.menu.map((section, index) => {
          const heading = splitFoodCourtMenuTitle(section.title);
          return <section key={index}><header className="fest-food-menu-heading"><h2>{heading.title}</h2>{heading.subtitle ? <p>{heading.subtitle}</p> : null}</header><ul>{section.items.map((item, itemIndex) => <li key={itemIndex}><div><strong>{item.name}</strong>{item.description ? <p>{item.description}</p> : null}{item.portion ? <small>{item.portion}</small> : null}</div>{item.price ? <span>{item.price}</span> : null}</li>)}</ul></section>;
        }) : <p className="fest-muted">Меню скоро появится.</p>}
      </section>
    </div>
  </div></section>;
}
