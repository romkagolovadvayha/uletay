import { FoodSearch } from '../components/FoodSearch';
import React, { useMemo, useState } from 'react';
import { ScreenHeader } from '../components/ScreenHeader';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FestivalCarousel } from '../components/FestivalControls.web';
import { FoodCourtCard } from '../components/FoodCourtCard';
import { useAppData } from '../context/DataContext';
import type { MoreStackParamList } from '../navigation/types';
import { findFood, FOOD_COURT_CATEGORIES, type FoodCourtFilter } from '../utils/foodCourtHelpers';
import { useFoodReviews } from '../hooks/useFoodReviews';
import { MENU_NOTICE } from '../../shared/public-facts';

export function FoodCourtScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'FoodCourtMain'>) {
  useFoodReviews();
  const { data } = useAppData();
  const [selected, setSelected] = useState<FoodCourtFilter>('all');
  const [query,setQuery] = useState('');
  const [budget,setBudget] = useState(0);
  const vendors = useMemo(() => findFood(data.foodcourt, selected, query, budget), [data.foodcourt, selected, query, budget]);

  return <section className="fest-screen" aria-labelledby="foodcourt-title">
    <div className="fest-inner" style={{ paddingTop: 0 }}>
      <ScreenHeader back inset title="Еда и напитки" titleId="foodcourt-title" />
      <p className="fest-muted" style={{ margin: '0 0 16px' }}>{MENU_NOTICE}</p>
      <div><FoodSearch query={query} onQuery={setQuery} budget={budget} onBudget={setBudget}/></div>
      <FestivalCarousel label="Категории фудкорта" items={FOOD_COURT_CATEGORIES} value={selected} onChange={id => setSelected(id as FoodCourtFilter)} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {vendors.length ? vendors.map(({vendor,dish}) => <FoodCourtCard key={vendor.id} vendor={vendor} dish={dish} onPress={() => navigation.navigate('FoodCourtDetail', { vendorId: vendor.id })} />) : <p className="fest-muted">Ничего не нашлось. Попробуй другую цену или запрос.</p>}
      </div>
    </div>
  </section>;
}
