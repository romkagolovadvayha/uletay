import { FoodSearch } from '../components/FoodSearch';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScreenHeader } from '../components/ScreenHeader';
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodCourtCard } from '../components/FoodCourtCard';
import { NativePills } from '../components/festival-native/native-controls';
import { useAppData } from '../context/DataContext';
import { MoreStackParamList } from '../navigation/types';
import { findFood, FOOD_COURT_CATEGORIES, FoodCourtFilter } from '../utils/foodCourtHelpers';
import { festivalNative as f } from '../theme/native-festival';
import { useFoodReviews } from '../hooks/useFoodReviews';

type Props = NativeStackScreenProps<MoreStackParamList, 'FoodCourtMain'>;

export function FoodCourtScreen({ navigation }: Props) {
  useFoodReviews();
  const { data } = useAppData();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<FoodCourtFilter>('all');

  const [query,setQuery] = useState('');
  const [budget,setBudget] = useState(0);
  const vendors = useMemo(() => findFood(data.foodcourt, selectedCategory, query, budget), [data.foodcourt, selectedCategory, query, budget]);

  return (
    <SafeAreaView style={f.screen} edges={['top']}>
      <ScreenHeader back title="Еда и напитки" />

      <View style={{ marginBottom: 10 }}>
        <View style={{ paddingHorizontal: 14 }}><FoodSearch query={query} onQuery={setQuery} budget={budget} onBudget={setBudget}/></View>
      <NativePills
          items={FOOD_COURT_CATEGORIES}
          selected={selectedCategory}
          onSelect={(id) => setSelectedCategory(id as FoodCourtFilter)}
          label="Категории фудкорта"
        />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[f.content, { paddingBottom: f.content.paddingBottom + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {vendors.length > 0 ? (
          vendors.map(({vendor,dish}) => (
            <FoodCourtCard
              key={vendor.id}
              vendor={vendor} dish={dish}
              onPress={() => navigation.navigate('FoodCourtDetail', { vendorId: vendor.id })}
            />
          ))
        ) : (
          <Text style={[f.muted, { fontSize: 16, lineHeight: 25 }]}>Ничего не нашлось. Попробуй другую цену или запрос.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
