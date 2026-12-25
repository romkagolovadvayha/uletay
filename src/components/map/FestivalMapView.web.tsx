import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FestivalMapViewProps } from './types';
import { useVenue, type VenueCommand } from './useVenue';
import { loadVenueFrame, postToVenue } from './VenueFrame';

export function FestivalMapView(props: FestivalMapViewProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [doc,setDoc] = useState<string>();
  const send = useCallback((message: VenueCommand) => postToVenue(frame, message), []);
  const {receive,fail} = useVenue(props,send);
  useEffect(() => loadVenueFrame(frame, setDoc, receive, fail), [receive, fail]);
  return doc ? <iframe ref={frame} title="Интерактивная карта фестиваля" sandbox="allow-scripts"
    srcDoc={doc} onError={fail} style={{display:'block',width:'100%',height:'100%',flex:1,minHeight:0,border:0,background:'#191820'}}/>
    : null;
}
