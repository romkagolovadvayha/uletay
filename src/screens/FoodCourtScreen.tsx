import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodCourtCard } from '../components/FoodCourtCard';
import { NativeHeading, NativePills, NativeEmpty } from '../components/festival-native/native-controls';
import { useAppData } from '../context/DataContext';
import { MoreStackParamList } from '../navigation/types';
import { FOOD_COURT_CATEGORIES, FoodCourtFilter } from '../utils/foodCourtHelpers';
import { festivalNative as f } from '../theme/native-festival';
import { useFoodReviews } from '../hooks/useFoodReviews';

type Props = NativeStackScreenProps<MoreStackParamList, 'FoodCourtMain'>;

export function FoodCourtScreen({ navigation }: Props) {
  useFoodReviews();
  const { data } = useAppData();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<FoodCourtFilter>('all');

  const vendors = useMemo(() => {
    if (selectedCategory === 'all') {
      return data.foodcourt;
    }
    return data.foodcourt.filter((vendor) => vendor.category === selectedCategory);
  }, [data.foodcourt, selectedCategory]);

  return (
    <SafeAreaView style={f.screen} edges={['top']}>
      <NativeHeading title="Фудкорт" kicker={`Улетай ${data.festival.year}`} />

      <View style={{ marginBottom: 10 }}>
        <NativePills
          items={FOOD_COURT_CATEGORIES}
          selected={selectedCategory}
          onSelect={(id) => setSelectedCategory(id as FoodCourtFilter)}
          label="Категории фудкорта"
        />
      </View>

      <ScrollView contentContainerStyle={[f.content, { paddingBottom: f.content.paddingBottom + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {vendors.length > 0 ? (
          vendors.map((vendor) => (
            <FoodCourtCard
              key={vendor.id}
              vendor={vendor}
              onPress={() => navigation.navigate('FoodCourtDetail', { vendorId: vendor.id })}
            />
          ))
        ) : (
          <NativeEmpty title="Нет точек в этой категории" />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
