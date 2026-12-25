import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { RootTabParamList } from '../navigation/types';
import { openMoreSection } from '../navigation/scheduleNavigation';
import type { FestivalNews } from '../hooks/useFestivalNews';
import { usePackingProgress } from '../hooks/usePackingProgress';
import { colors } from '../theme/colors';
import { appFont } from '../theme/typography';
import { MotionPressable } from './MotionPressable';
import { OfflineNotice } from './OfflineNotice';

function PackingStatus({ fraction, size }: { fraction: number; size: number }) {
  if (fraction === 0) return <Ionicons name="bag-handle-outline" size={size} color={colors.primary} />;
  if (fraction === 1) return <Ionicons name="checkmark-circle-outline" size={size} color={colors.primary} />;
  const circumference = 2 * Math.PI * 9;
  return (
    <View style={[s.progress, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none" strokeWidth={1.75} accessible={false} style={StyleSheet.absoluteFill}>
        <Circle cx={10} cy={10} r={9} stroke={colors.primarySubtle} />
        <Circle
          cx={10} cy={10} r={9} stroke={colors.primary} strokeLinecap="round"
          strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - fraction)}
          transform="rotate(-90 10 10)"
        />
      </Svg>
      <Ionicons name="bag-handle-outline" size={size - 8} color={colors.primary} />
    </View>
  );
}

function TripShortcuts() {
  const nav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const packing = usePackingProgress();
  const { width, fontScale } = useWindowDimensions();
  const rowWidth = Math.min(width - 40, 400) / fontScale;
  const stacked = rowWidth < 275;
  const narrow = !stacked && rowWidth < 300;
  const iconSize = narrow ? 18 : 20;
  const fontSize = stacked || rowWidth >= 325 ? 14 : narrow ? 12 : 13;
  const progress = packing.ready && packing.total > 0 ? packing.done / packing.total : 0;
  const actions = [
    {
      label: 'Собраться',
      icon: <PackingStatus fraction={progress} size={iconSize} />,
      description: progress ? `Собрано ${packing.done} из ${packing.total}` : undefined,
      open: () => openMoreSection(nav, { screen: 'PackingList' }),
    },
    {
      label: 'Как добраться',
      icon: <Ionicons name="navigate-outline" size={iconSize} color={colors.primary} />,
      open: () => nav.navigate('MapTab', { directions: true }),
    },
  ];
  return (
    <View style={[s.tripRow, stacked && s.stacked]}>
      {actions.map(action => (
        <MotionPressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.description ? `${action.label}. ${action.description}` : action.label}
          onPress={action.open}
          style={[s.tripButton, !stacked && s.paired, narrow && s.tight]}
        >
          {action.icon}
          <Text style={[s.tripLabel, { fontSize }]}>{action.label}</Text>
        </MotionPressable>
      ))}
    </View>
  );
}

export function HomeShortcuts({live,news}: {live:boolean;news:FestivalNews}) {
  const nav=useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const next=news.items.find(item=>!news.seen.has(item.id));
  const shortcuts=[
    {label:'Карта',icon:'map-outline',open:()=>nav.navigate('MapTab')},
    {label:'Вода',icon:'water-outline',open:()=>nav.navigate('MapTab',{category:'water'})},
    {label:'Туалет',icon:'male-female-outline',open:()=>nav.navigate('MapTab',{category:'toilet'})},
    {label:'Еда',icon:'restaurant-outline',open:()=>nav.navigate('MapTab',{category:'foodcourt'})},
    {label:'Помощь',icon:'medkit-outline',open:()=>nav.navigate('HelpTab')},
  ] as const;
  return <View style={s.wrap}>
    {live ? <View style={s.row}>{shortcuts.map(item=>
      <MotionPressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={item.open}
        style={[s.button,{flexDirection:'column',paddingVertical:9,gap:4}]}>
        <Ionicons name={item.icon} size={21} color={item.label==='Помощь'?'#ff9e9e':colors.primary}/>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.label,{fontSize:10}]}>{item.label}</Text>
      </MotionPressable>)}</View> : <TripShortcuts/>}
    {next && <MotionPressable accessibilityRole="button" onPress={()=>nav.navigate('HomeTab',{notifications:true})}
      style={[s.row,{minHeight:44,alignItems:'center',justifyContent:'center'}]}>
      <Ionicons name="notifications-outline" color={colors.primary} size={17}/>
      <Text style={s.label} numberOfLines={2}>{next.title}</Text>
      <Ionicons name="chevron-forward" color={colors.textSecondary} size={15}/>
    </MotionPressable>}
    <OfflineNotice/>
  </View>;
}
const s=StyleSheet.create({
  wrap:{width:'100%',maxWidth:440,gap:8,marginTop:16,alignSelf:'center'},
  row:{flexDirection:'row',gap:7},
  button:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',flex:1,minHeight:62,
    borderRadius:17,backgroundColor:'rgba(51,28,42,.85)',paddingHorizontal:4},
  label:{...appFont('semiBold'),color:colors.text,fontSize:12,lineHeight:17,flexShrink:1,textAlign:'center'},
  tripRow: { width: '100%', maxWidth: 400, alignSelf: 'center', flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  paired: { flex: 1, minWidth: 0 },
  tripButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    minHeight: 48, paddingHorizontal: 6, paddingVertical: 10, borderRadius: 999,
    backgroundColor: 'rgba(60,40,54,.8)',
  },
  tripLabel: {
    ...appFont('semiBold'), color: colors.text, lineHeight: 20,
    letterSpacing: -0.2, textAlign: 'center', flexShrink: 1, includeFontPadding: false,
  },
  tight: { gap: 5 },
  progress: { alignItems: 'center', justifyContent: 'center' },
});
