import { appFont } from '../theme/typography';
import {uniqueArtistProfiles} from '../../shared/artist-identity';
import { pillStyles } from '../theme/pillStyles';
import React,{useDeferredValue,useMemo,useState} from 'react';
import {FlatList,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAppData} from '../context/DataContext';
import {useFavorites} from '../hooks/useFavorites';
import {NativeArtistCard} from '../components/festival-native/native-artist-card';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionTabs } from '../components/festival-native/SectionTabs';
import {NativeIconButton,NativeSearch,NativeEmpty} from '../components/festival-native/native-controls';
import {LiquidDialog} from '../components/LiquidDialog';
import {MotionPressable} from '../components/MotionPressable';
import {buildHeadlinerYearCategories,filterHeadlinersList,getPreviousHeadlinerYears,getSelectableHeadlinerYears,HEADLINER_SORT_OPTIONS,type HeadlinerSortMode} from '../utils/headlinerHelpers';
import {festivalNative as f} from '../theme/native-festival';
import type {HeadlinersStackParamList,MoreStackParamList} from '../navigation/types';
type Sort = HeadlinerSortMode | 'alpha';
const defaultSort = 'popularity';
export function HeadlinersScreen({navigation,route}:NativeStackScreenProps<HeadlinersStackParamList|MoreStackParamList,'HeadlinersMain'>){
  const {data,isInitialLoading}=useAppData(),favorites=useFavorites(),{width}=useWindowDimensions(),insets=useSafeAreaInsets();
  const [query,setQuery]=useState(''),needle=useDeferredValue(query),[localSearch,setSearch]=useState(false);
  const [sort, setSort] = useState<Sort>(defaultSort);
  const [draft, setDraft] = useState<Sort>(defaultSort);
  const [panel, setPanel] = useState(false);
  const search=localSearch||String(route.params?.search)==='true';
  const year=route.params?.year&&/^\d{4}$/.test(route.params.year)?route.params.year:String(data.festival.year);
  const years=useMemo(()=>buildHeadlinerYearCategories(getSelectableHeadlinerYears(data.headliners,data.festival.year)),[data]);
  const previous=data.headliners.some(artist=>artist.years.includes(Number(year)))?undefined:getPreviousHeadlinerYears(data.headliners,Number(year),1)[0];
  const displayedYear=previous??Number(year);
  const items = useMemo(() => {
    const list = filterHeadlinersList(uniqueArtistProfiles(data.headliners), {
      year: displayedYear, query: needle, sort: sort === 'alpha' ? defaultSort : sort,
    });
    if (sort === 'alpha') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    return list;
  }, [data.headliners, displayedYear, needle, sort]);
  const activeFilters = sort !== defaultSort;
  const closeSearch=()=>{setSearch(false);setQuery('');navigation.setParams({search:undefined});};
  return <SafeAreaView style={f.screen} edges={['top']}>
    <ScreenHeader title="Артисты">
      <NativeIconButton
        name="options-outline"
        label="Фильтры артистов"
        active={activeFilters}
        onPress={() => { setDraft(sort); setPanel(true); }}
      />
      <NativeIconButton
        name={search ? 'close' : 'search-outline'}
        label={search ? 'Закрыть поиск' : 'Поиск артистов'}
        onPress={() => search ? closeSearch() : setSearch(true)}
      />
    </ScreenHeader>
    <NativeSearch open={search} value={query} onChange={setQuery} onClose={closeSearch}/>
    <SectionTabs
      label="Год фестиваля"
      items={years}
      value={year}
      onChange={year=>navigation.setParams({year})}
      scrollable
    />
    <FlatList data={items} keyExtractor={item=>item.id} numColumns={2} initialNumToRender={8} maxToRenderPerBatch={6} windowSize={7} removeClippedSubviews={false} showsVerticalScrollIndicator={false} columnWrapperStyle={{gap:12,marginBottom:12}} contentContainerStyle={[f.content,{paddingBottom:84+insets.bottom}]} ListHeaderComponent={previous?<Text style={[f.muted,{paddingBottom:14}]}>Состав {year} пока не объявлен. Артисты {previous} года.</Text>:null} renderItem={({item})=><NativeArtistCard artist={item} width={(width-40)/2} saved={favorites.isArtistFavorite(item.id)} onSave={()=>favorites.toggleArtistFavorite(item.id)} onOpen={()=>navigation.navigate('HeadlinerDetail',{headlinerId:item.id})}/>} ListEmptyComponent={<NativeEmpty loading={isInitialLoading} title={isInitialLoading?'Загружаем артистов':'Артисты не найдены'} description="Попробуй другой год или поисковый запрос."/>}/>
    <LiquidDialog variant="sheet" open={panel} onClose={() => setPanel(false)} title="Фильтры"
      actions={[
        { label: 'Сбросить', onPress: () => setDraft(defaultSort) },
        { label: 'Показать артистов', tone: 'primary', onPress: () => { setSort(draft); setPanel(false); } },
      ]}>
      <Text style={[f.body, appFont('semiBold'), { fontSize: 16, lineHeight: 24 }]}>Порядок</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Порядок" style={[pillStyles.row, { flexWrap: 'wrap' }]}>
        {[...HEADLINER_SORT_OPTIONS, { id: 'alpha' as const, label: 'А–Я' }].map(option => {
          const active = draft === option.id;
          return (
            <MotionPressable key={option.id} accessibilityRole="radio" accessibilityState={{ checked: active }}
              onPress={() => setDraft(option.id)}
              style={[pillStyles.tab, active && pillStyles.selected]}>
              <Text style={[pillStyles.label, active && pillStyles.selectedLabel]}>{option.label}</Text>
            </MotionPressable>
          );
        })}
      </View>
    </LiquidDialog>
  </SafeAreaView>;
}
