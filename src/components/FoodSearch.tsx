import React, { useState } from 'react';
import { View, TextInput, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { RootTabParamList } from '../navigation/types';
import type { FoodCourtVendor } from '../types';
import { useAppData } from '../context/DataContext';
import { colors } from '../theme/colors';
import { festivalNative as f } from '../theme/native-festival';
import { NativeButton } from './festival-native/native-controls';
import { MotionPressable } from './MotionPressable';
import { LiquidDialog } from './LiquidDialog';

export function FoodSearch({query, onQuery, budget, onBudget}: {
  query: string; onQuery: (q: string) => void; budget: number; onBudget: (price: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <View style={{flexDirection:'row',gap:8,marginBottom:12}}>
      <View style={[f.glass,{flex:1,flexDirection:'row',alignItems:'center',paddingLeft:12,gap:7,borderRadius:20}]}>
        <Ionicons name="search" size={17} color={colors.textSecondary}/>
        <TextInput accessibilityLabel="Поиск по меню" placeholder="Блюдо или кафе" placeholderTextColor={colors.textSecondary}
          value={query} onChangeText={onQuery} returnKeyType="search" style={[f.body,{fontSize:13,minWidth:0,flex:1,height:44}]}/>
        {!!query && <MotionPressable accessibilityRole="button" accessibilityLabel="Очистить поиск"
          onPress={()=>onQuery('')} style={{padding:11}}><Ionicons name="close" size={18} color={colors.text}/></MotionPressable>}
      </View>
      <NativeButton icon={budget ? undefined : 'options-outline'} primary={!!budget} label={budget ? 'До '+budget+' ₽' : 'Цена'}
        onPress={()=>setOpen(true)} style={{paddingHorizontal:12}}/>
    </View>
    <LiquidDialog open={open} onClose={()=>setOpen(false)} title="Цена за позицию" variant="sheet">
      {[0, 200, 350, 500, 800].map(value=><NativeButton key={value} label={value ? 'До '+value+' ₽' : 'Любая цена'}
        primary={value===budget} onPress={()=>{onBudget(value); setOpen(false);}}/>)}
    </LiquidDialog>
  </>;
}

export function FoodLocation({vendor}: {vendor: FoodCourtVendor}) {
  const {data} = useAppData();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const point = data.mapPois?.features.find(({properties:p})=>
    (p.link?.type==='foodcourt' && p.link.id===vendor.id) ||
    (p.category==='foodcourt' && p.name.trim().toLowerCase()===vendor.name.trim().toLowerCase()));
  const location = vendor.location?.trim();
  return <View style={{gap:8}}>
    {location && !/^фуд[ -]?корт$/i.test(location) ? <Text style={f.body}>{location}</Text> : null}
    <NativeButton icon="location-outline" label={point ? 'Показать на карте' : 'Зоны питания на карте'}
      onPress={()=>navigation.navigate('MapTab', point ? {poiId:point.properties.id,routeTo:false} : {category:'foodcourt'})}/>
  </View>;
}
