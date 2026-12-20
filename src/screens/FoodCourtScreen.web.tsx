import React, { useMemo, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FestivalCarousel } from '../components/FestivalControls.web';
import { FoodCourtCard } from '../components/FoodCourtCard';
import { useAppData } from '../context/DataContext';
import type { MoreStackParamList } from '../navigation/types';
import { FOOD_COURT_CATEGORIES, type FoodCourtFilter } from '../utils/foodCourtHelpers';
import { useFoodReviews } from '../hooks/useFoodReviews';
import { MENU_NOTICE } from '../../shared/public-facts';

export function FoodCourtScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'FoodCourtMain'>) {
  useFoodReviews();
  const { data } = useAppData();
  const [selected, setSelected] = useState<FoodCourtFilter>('all');
  const vendors = useMemo(() => selected === 'all' ? data.foodcourt : data.foodcourt.filter(vendor => vendor.category === selected), [data.foodcourt, selected]);

  return <section className="fest-screen" aria-labelledby="foodcourt-title">
    <div className="fest-inner">
      <header className="fest-heading"><div><div className="fest-eyebrow">Улетай</div><h1 id="foodcourt-title">Фудкорт</h1><p className="fest-muted">{MENU_NOTICE}</p></div></header>
      <FestivalCarousel label="Категории фудкорта" items={FOOD_COURT_CATEGORIES} value={selected} onChange={id => setSelected(id as FoodCourtFilter)} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {vendors.length ? vendors.map(vendor => <FoodCourtCard key={vendor.id} vendor={vendor} onPress={() => navigation.navigate('FoodCourtDetail', { vendorId: vendor.id })} />) : <p className="fest-muted">Нет точек в этой категории</p>}
      </div>
    </div>
  </section>;
}
