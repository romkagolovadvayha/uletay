import React,{createContext,useCallback,useContext,useEffect,useId,useMemo,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import Animated,{Easing,useAnimatedStyle,useSharedValue,withDelay,withTiming,useReducedMotion} from 'react-native-reanimated';
import {MotionPressable} from './MotionPressable';
import {colors} from '../theme/colors';
import {appFont} from '../theme/typography';
import {festivalNative as f} from '../theme/native-festival';

type BurstOrigin={source:string;id:number;x:number;y:number};
type BurstOverlay={show:(source:string,target:View)=>void;clear:(source:string)=>void};
const BurstContext=createContext<BurstOverlay|null>(null);

/** Draw outside list viewports while keeping the cards themselves clipped during scrolling. */
export function FavoriteBurstProvider({children}:{children:React.ReactNode}){
  const layer=useRef<View>(null),sequence=useRef(0),mounted=useRef(true);
  const pending=useRef(new Map<string,number>()),timers=useRef(new Map<string,ReturnType<typeof setTimeout>>());
  const [bursts,setBursts]=useState<BurstOrigin[]>([]);
  useEffect(()=>{mounted.current=true;const activeTimers=timers.current,activePending=pending.current;return()=>{mounted.current=false;activeTimers.forEach(clearTimeout);activeTimers.clear();activePending.clear();};},[]);
  const clear=useCallback((source:string)=>{
    if(!pending.current.delete(source))return;
    const timer=timers.current.get(source);if(timer)clearTimeout(timer);timers.current.delete(source);
    if(mounted.current)setBursts(current=>current.filter(burst=>burst.source!==source));
  },[]);
  const show=useCallback((source:string,target:View)=>{
    clear(source);const id=++sequence.current;pending.current.set(source,id);
    target.measureInWindow((x,y,width)=>{
      if(!mounted.current||pending.current.get(source)!==id||width<=0)return;
      layer.current?.measureInWindow((layerX,layerY)=>{
        if(!mounted.current||pending.current.get(source)!==id)return;
        setBursts(current=>[...current,{source,id,x:x-layerX+width/2,y:y-layerY+16}]);
        timers.current.set(source,setTimeout(()=>clear(source),650));
      });
    });
  },[clear]);
  const value=useMemo(()=>({show,clear}),[show,clear]);
  return <BurstContext.Provider value={value}><View style={styles.provider}>{children}<View ref={layer} collapsable={false} nativeID="favorite-burst-overlay" pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.overlay}>{bursts.map(burst=><View key={burst.id} style={{position:'absolute',left:burst.x,top:burst.y}}><BurstParticles/></View>)}</View></View></BurstContext.Provider>;
}

function Particle({index}:{index:number}){
  const p=useSharedValue(0);
  useEffect(()=>{p.set(withDelay(index*12,withTiming(1,{duration:460,easing:Easing.out(Easing.quad)})));},[index,p]);
  const style=useAnimatedStyle(()=>{const v=p.get(),angle=-Math.PI+index*Math.PI/8;return {opacity:1-v,transform:[{translateX:Math.cos(angle)*(35+index%3*8)*v},{translateY:Math.sin(angle)*55*v-12*v},{rotate:`${(index-4)*12*v}deg`},{scale:(.4+Math.sin(v*Math.PI)*.8)}]};});
  return <Animated.View pointerEvents="none" style={[styles.particle,style]}><Ionicons name={index%3?'heart':'sparkles'} size={index%3?12:16} color={index%2?'#ffda00':'#fff3b5'}/></Animated.View>;
}
function BurstParticles(){return <>{Array.from({length:9},(_,index)=><Particle key={index} index={index}/>)}</>;}

export function FavoriteBurst({isFavorite,onToggleFavorite,size=24,label,caption,inHeader=false,canToggle,disabled,actionLabel,unclipped=false}:{isFavorite?:boolean;onToggleFavorite?:()=>void;size?:number;label?:string;caption?:string;inHeader?:boolean;canToggle?:()=>boolean;disabled?:boolean;actionLabel?:string;unclipped?:boolean}){
  const [burst,setBurst]=useState(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),reduced=useReducedMotion();
  const anchor=useRef<View>(null),source=useId(),overlay=useContext(BurstContext);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
  useEffect(()=>()=>overlay?.clear(source),[overlay,source]);
  return <View ref={anchor} collapsable={false} style={[styles.root,caption&&{width:'100%'}]}><MotionPressable disabled={disabled} accessibilityRole="button" accessibilityLabel={actionLabel||`${isFavorite?'Убрать из избранного':'Добавить в избранное'}${label?`: ${label}`:''}`} accessibilityState={{selected:!!isFavorite,disabled}} onPress={event=>{event.stopPropagation();if(canToggle&&!canToggle())return;if(timer.current)clearTimeout(timer.current);if(!isFavorite&&!reduced){if(unclipped&&overlay&&anchor.current){setBurst(0);overlay.show(source,anchor.current);}else{setBurst(v=>v+1);timer.current=setTimeout(()=>setBurst(0),650);}}else{setBurst(0);overlay?.clear(source);}onToggleFavorite?.();}} style={[styles.button,inHeader&&f.headerIcon,inHeader&&isFavorite&&f.headerIconSelected]}><Ionicons name={isFavorite?'heart':'heart-outline'} size={size} color={isFavorite?colors.primary:colors.text}/>{caption?<Text style={{color:colors.text,...appFont('semiBold')}}>{caption}</Text>:null}</MotionPressable>{burst>0?<View key={burst} pointerEvents="none" style={styles.particles}><BurstParticles/></View>:null}</View>;
}
const styles=StyleSheet.create({provider:{flex:1},overlay:{...StyleSheet.absoluteFill,zIndex:1000,overflow:'visible'},root:{width:44,minHeight:44,overflow:'visible',zIndex:3},button:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:10},particles:{position:'absolute',left:'50%',top:16,overflow:'visible'},particle:{position:'absolute',left:-7,top:-7}});
