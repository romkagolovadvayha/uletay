import React, {useRef, useState} from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { NativeButton } from './festival-native/native-controls';
import { ArtistImage } from './ArtistImage';
import { festivalNative as f } from '../theme/native-festival';
import { colors } from '../theme/colors';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import type { ProgramEvent } from './programEvents';

export type PosterProps = {year:number; events:ProgramEvent[]};
export function PlanPoster({events,year}:PosterProps) {
  const view = useRef<View>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const send = async () => {
    setBusy(true);
    setError(false);
    let uri: string | undefined;
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error('Share unavailable');
      uri = await captureRef(view, {format:'png',result:'tmpfile'});
      await Sharing.shareAsync(uri,{mimeType:'image/png',UTI:'public.png',dialogTitle:'Мой план · Улетай'});
    } catch {setError(true);}
    finally { if(uri) releaseCapture(uri); setBusy(false); }
  };
  return <>
    <View ref={view} collapsable={false}>
      <LinearGradient colors={['#72163a','#290d20','#190f1c']} style={{padding:16,gap:12}}>
        <Text style={[f.eyebrow,{color:colors.primary}]}>УЛЕТАЙ {year}    /    МОЙ ПЛАН</Text>
        <Text style={f.sectionTitle}>{formatDayMonthLabel(events[0].day)}</Text>
        {events.map(e=><View key={e.key} style={{flexDirection:'row',alignItems:'center',gap:10}}>
          <ArtistImage artist={e.artist} imageUrl={e.imageUrl} style={{width:60,height:60,borderRadius:13}}/>
          <View style={{flex:1}}>
            <Text style={f.body}>{e.artist}</Text>
            <Text style={[f.muted,{color:colors.primary}]}>{e.startTime}–{e.endTime}</Text>
            <Text style={f.muted}>{e.place}</Text>
          </View>
        </View>)}
      </LinearGradient>
    </View>
    <NativeButton icon="image-outline" label="Отправить картинкой" busy={busy} onPress={()=>void send()}/>
    {error && <Text style={f.muted}>Не удалось создать картинку. Поделись ссылкой.</Text>}
  </>;
}
