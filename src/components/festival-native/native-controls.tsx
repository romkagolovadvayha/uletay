import { pillStyles } from '../../theme/pillStyles';
import React,{useEffect,useRef} from 'react';
import {ActivityIndicator,BackHandler,Keyboard,ScrollView,StyleSheet,Text,TextInput,View,type StyleProp,type ViewStyle,type TextStyle} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import Animated,{Easing,useAnimatedStyle,useSharedValue,withTiming,useReducedMotion} from 'react-native-reanimated';
import {MotionPressable} from '../MotionPressable';
import {colors} from '../../theme/colors';
import {appFont} from '../../theme/typography';
import {festivalNative as f} from '../../theme/native-festival';

type IconName=React.ComponentProps<typeof Ionicons>['name'];
export function NativeIconButton({name,label,onPress,active=false,disabled=false,style}:{name:IconName;label:string;onPress:()=>void;active?:boolean;disabled?:boolean;style?:StyleProp<ViewStyle>}){
  return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active,disabled}} disabled={disabled} onPress={onPress} hitSlop={4} style={[f.headerIcon,active&&f.headerIconSelected,style]}><Ionicons name={name} size={21} color={active?colors.primary:colors.text}/></MotionPressable>;
}
export function NativeButton({label,onPress,primary=false,disabled=false,busy=false,icon,style,labelStyle}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean;busy?:boolean;icon?:IconName;style?:StyleProp<ViewStyle>;labelStyle?:StyleProp<TextStyle>}){
  return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:disabled||busy,busy}} onPress={onPress} disabled={disabled||busy} style={[styles.button,primary&&styles.primary,(disabled||busy)&&{opacity:.5},style]}>{busy?<ActivityIndicator color={primary?colors.primaryText:colors.primary}/>:icon?<Ionicons name={icon} size={19} color={primary?colors.primaryText:colors.text}/>:null}<Text style={[styles.buttonText,primary&&{color:colors.primaryText},labelStyle]}>{label}</Text></MotionPressable>;
}
export function NativeSearch({open,value,onChange,onClose,placeholder='Найти артиста'}:{open:boolean;value:string;onChange:(value:string)=>void;onClose:()=>void;placeholder?:string}){
  const input=useRef<TextInput>(null),progress=useSharedValue(open?1:0),reduced=useReducedMotion();
  const focused=useIsFocused();
  useEffect(()=>{if(!open||!focused)return;const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{onClose();return true;});return()=>subscription.remove();},[open,focused,onClose]);
  useEffect(()=>{progress.set(withTiming(open?1:0,{duration:reduced?0:180,easing:Easing.bezier(.23,1,.32,1)}));if(!open){input.current?.blur();return;}const timer=setTimeout(()=>input.current?.focus(),reduced?0:100);return()=>clearTimeout(timer);},[open,progress,reduced]);
  const animation=useAnimatedStyle(()=>({height:progress.get()*56,opacity:progress.get(),transform:[{translateY:(1-progress.get())*-8}]}));
  return <Animated.View pointerEvents={open?'auto':'none'} accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'} style={[styles.searchWrap,animation]}><View style={styles.search}><Ionicons name="search-outline" size={19} color={colors.textSecondary}/><TextInput ref={input} editable={open} value={value} onChangeText={onChange} accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor="#ac9da7" autoCorrect={false} autoCapitalize="none" returnKeyType="search" onSubmitEditing={()=>Keyboard.dismiss()} style={styles.input}/><MotionPressable accessibilityRole="button" accessibilityLabel={value?'Очистить поиск':'Закрыть поиск'} onPress={()=>value?onChange(''):onClose()} style={styles.clear}><Ionicons name="close" size={19} color={colors.textSecondary}/></MotionPressable></View></Animated.View>;
}
type PillsProps = {
  items: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
  label?: string;
  inset?: number;
};

export function NativePills({ items, selected, onSelect, label, inset = 14 }: PillsProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      accessibilityRole="tablist" accessibilityLabel={label}
      contentContainerStyle={[pillStyles.row, styles.pills, { paddingHorizontal: inset }]}>
      {items.map(item => {
        const active = item.id === selected;
        return (
          <MotionPressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label}
            accessibilityState={{ selected: active }} onPress={() => onSelect(item.id)}
            style={[pillStyles.tab, active && pillStyles.selected]}>
            <Text style={[pillStyles.label, active && pillStyles.selectedLabel]}>{item.label}</Text>
          </MotionPressable>
        );
      })}
    </ScrollView>
  );
}
export function NativeEmpty({title,description,loading=false,onRetry}:{title:string;description?:string;loading?:boolean;onRetry?:()=>void}){return <View style={styles.empty}>{loading?<ActivityIndicator color={colors.primary} size="large"/>:null}<Text style={[f.sectionTitle,{textAlign:'center'}]}>{title}</Text>{description?<Text style={[f.muted,{textAlign:'center'}]}>{description}</Text>:null}{onRetry?<NativeButton label="Повторить" onPress={onRetry}/>:null}</View>;}
export const nativeControlStyles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13},label:{...appFont('medium'),fontSize:14,color:colors.text,flex:1}});
const styles=StyleSheet.create({
  button:{minHeight:44,paddingHorizontal:18,paddingVertical:12,borderRadius:24,backgroundColor:'rgba(255,255,255,.075)',flexDirection:'row',gap:9,alignItems:'center',justifyContent:'center'},primary:{backgroundColor:colors.primary},buttonText:{...appFont('semiBold'),fontSize:13,lineHeight:18,color:colors.text,flexShrink:1},
  searchWrap:{paddingHorizontal:14,overflow:'hidden'},search:{height:44,flexDirection:'row',gap:9,paddingLeft:13,alignItems:'center',borderRadius:16,backgroundColor:'rgba(255,255,255,.075)',borderWidth:1,borderColor:'rgba(255,218,0,.5)'},input:{flex:1,...appFont('regular'),fontSize:16,lineHeight:22,color:colors.text,paddingVertical:8,minWidth:0},clear:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  pills:{paddingVertical:5,alignItems:'center'},
  empty:{flexGrow:1,padding:30,gap:14,alignItems:'center',justifyContent:'center',minHeight:230},
});
