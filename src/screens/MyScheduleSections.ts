import { uniqueArtistProfiles } from '../../shared/artist-identity';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useMemo, useState } from 'react';
import { useAppData } from '../context/DataContext';
import { useFavorites } from '../hooks/useFavorites';
import type { RootTabParamList } from '../navigation/types';

export type FavoritesScreenProps = {
  navigation: BottomTabNavigationProp<RootTabParamList, 'FavoritesTab'>;
};
type Section = 'artists' | 'food';

export function useFavoriteSections(navigation: FavoritesScreenProps['navigation']) {
  const { data } = useAppData();
  const favorites = useFavorites();
  const { planEvents, isArtistFavorite, isFoodFavorite } = favorites;
  const [selected, select] = useState<Section | null>(null);

  const performances = planEvents.filter(event => event.kind === 'performance').length;
  const plan = {
    title: 'Мой план · ' + planEvents.length,
    subtitle: planEvents.length
      ? 'Выступления · ' + performances + '    Автографы · ' + (planEvents.length - performances)
      : 'Выступления и автограф-сессии',
    open: () => navigation.navigate('ScheduleTab', { screen: 'ScheduleMain', params: { view: 'plan' } }),
  };
  const artists = useMemo(
    () => uniqueArtistProfiles(data.headliners).filter((item) => isArtistFavorite(item.id)),
    [data.headliners, isArtistFavorite],
  );
  const food = useMemo(
    () => data.foodcourt.filter((item) => isFoodFavorite(item.id)),
    [data.foodcourt, isFoodFavorite],
  );

  const tabs = [
    {
      id: 'artists',
      label: 'Артисты',
      count: artists.length,
      empty: 'Пока нет артистов',
      hint: 'Отметь любимого артиста, и его выступления появятся в твоём плане.',
      action: 'Выбрать артистов',
      open: () => navigation.navigate('HeadlinersTab', { screen: 'HeadlinersMain' }),
    },
    {
      id: 'food',
      label: 'Еда и напитки',
      count: food.length,
      empty: 'Пока нет заведений',
      hint: 'Нажми на сердечко в карточке заведения, чтобы быстро найти его меню.',
      action: 'Открыть фудкорт',
      open: () => navigation.navigate('MoreTab', { screen: 'FoodCourtMain' }),
    },
  ] as const;
  const current =
    tabs.find((tab) => tab.id === selected) ?? tabs.find((tab) => tab.count > 0) ?? tabs[0];
  return { favorites, plan, artists, food, tabs, current, select };
}
