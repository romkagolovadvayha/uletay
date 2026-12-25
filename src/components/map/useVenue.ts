import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatestRef } from '../../hooks/useLatestRef';
import { useMapCamera } from './use-map-camera';
import { useMapMotion } from './MapMotionConfig';
import { buildSiteData, locateOnPlan, onPlan, sitePoint, siteRoutes } from './siteData';
import { resolveMediaUrl } from '../../config/api';
import { sendSiteImages } from './siteImages';
import { fromSite } from './siteProjection';
import type { FestivalMapViewProps } from './types';

export type VenueCommand = {type:string;[key:string]:unknown};

function sameLive(a: FestivalMapViewProps['liveStages'], b: FestivalMapViewProps['liveStages']) {
  if (a === b) return true;
  const stages = Object.keys(a ?? {});
  return stages.length === Object.keys(b ?? {}).length && stages.every(id => a?.[id] === b?.[id]);
}

export function useVenue(props: FestivalMapViewProps, send: (cmd:VenueCommand)=>void) {
  const attach = useMapCamera(props.onMapReady);
  const current = useLatestRef(props);
  const cancelImages = useRef<(()=>void) | null>(null);
  const { reduceMotion } = useMapMotion();
  const {active=true,config,zones,pois,filter,userLocation,routeSegments,userMarkers,meetingPoint,viewInsets,liveStages} = props;
  const source = useMemo(()=>({zones,pois,filter}),[zones,pois,filter]);
  const routes = useMemo(()=>siteRoutes(routeSegments),[routeSegments]);
  const mode = props.viewMode ?? '3d';
  const state = useMemo(()=>({
    mode, reduceMotion, top:viewInsets?.top, bottom:viewInsets?.bottom, sidePanel:viewInsets?.sidePanel,
    zone:props.selectedZoneId, poi:props.selectedPoiId, picking:props.coordinatePicking,
    pitchGroup:props.pitchGroup, follow:props.followUser, user:locateOnPlan(userLocation), accuracy:userLocation?.accuracy,
    saved:(userMarkers ?? []).map(m=>({kind:m.kind,point:locateOnPlan(m.coordinate)})),
    pin:locateOnPlan(props.pickedPoint),meeting:locateOnPlan(meetingPoint),routes,
  }),[mode,reduceMotion,viewInsets?.top,viewInsets?.bottom,viewInsets?.sidePanel,props.selectedZoneId,props.selectedPoiId,
    props.coordinatePicking,props.pitchGroup,props.followUser,userLocation,userMarkers,meetingPoint,props.pickedPoint,routes]);
  const snapshot = useMemo(()=>({active,config,source,state,liveStages}),[active,config,source,state,liveStages]);
  const newest = useLatestRef(snapshot);
  const sent = useRef<typeof snapshot | null>(null);
  const sync = useCallback((initial = false) => {
    const prev = initial ? null : sent.current;
    if (!initial && !prev) return; // Wait for the WebView's ready message.
    const next = newest.current;
    if (!next.active) {
      if (prev?.active !== false) send({type:'activity',active:false});
      // A freshly loaded renderer still needs its initial site and state to
      // acknowledge the first frame. Later changes wait for the next focus.
      if (prev) {
        if (prev.active) sent.current = {...prev,active:false};
        return;
      }
    }
    if (!prev || prev.config.adminOverlay !== next.config.adminOverlay || prev.source.zones !== next.source.zones) {
      cancelImages.current?.();
      cancelImages.current = sendSiteImages(next.config,next.source.zones,resolveMediaUrl,send);
    }
    if (prev?.source !== next.source) send({type:'site',data:buildSiteData(next.source)});
    const previousObjects = prev?.config.venueObjects;
    const objects = next.config.venueObjects;
    if (objects !== previousObjects && (Object.keys(objects ?? {}).length || Object.keys(previousObjects ?? {}).length)) {
      // A complete snapshot also removes edits reset in the CMS.
      send({type:'objects',data:objects ?? {}});
    }
    if (prev?.state !== next.state || !sameLive(prev.liveStages,next.liveStages)) {
      send({type:'state',data:{...next.state,live:next.liveStages}});
    }
    if (prev && !prev.active) send({type:'activity',active:true});
    sent.current = next;
  }, [newest,send]);
  useEffect(()=>sync(),[snapshot,sync]);
  const reset = useCallback(()=>{sent.current=null;cancelImages.current?.();attach(null);},[attach]);
  useEffect(()=>reset,[reset]);
  const fail = useCallback(()=>{reset();current.current.onMapLoadError?.();},[current,reset]);

  const receive = useCallback((msg:unknown)=>{
    if (!msg || typeof msg!=='object' || !('type' in msg)) return;
    const {type,kind,id,x,z} = msg as VenueCommand;
    const p = current.current;
    switch (type) {
      case 'ready': {
        sync(true);
        attach({
          showFestival:()=>send({type:'home'}),
          zoomBy:delta=>send({type:'zoom',delta}),
          flyTo:(lat,lng,zoom=p.config.defaultZoom,sheetHeight)=>{
            const point=locateOnPlan({lat,lng});
            if (!point) {send({type:'home'});return;}
            const [x,z]=point;
            send({type:'focus',x,z,zoom,sheetHeight});
          },
          fitRoute:(coordinates,sheetHeight)=>{
            const points=coordinates.map(sitePoint).filter(onPlan);
            if(points.length) send({type:'fit',points,sheetHeight});
          },
        });
        break;
      }
      case 'drawn': p.onMapLoaded?.(); break;
      case 'error': fail();break;
      case 'interact': p.onMapInteraction?.();break;
      case 'group':
        if(typeof id==='string' && !p.coordinatePicking) p.onPitchGroupPress?.(id);
        break;
      case 'place': {
        if (p.coordinatePicking || typeof id!=='string') return;
        if (kind==='zone') {
          const zone=p.zones?.features.find(z=>z.properties.id===id);
          if(zone){
            if(typeof x==='number' && typeof z==='number' && onPlan([x,z])){
              const [lng,lat]=fromSite(x,z);
              p.onZonePress(zone,{lng,lat});
            }else p.onZonePress(zone);
          }
        } else if(kind==='poi') {
          const poi=p.pois?.features.find(z=>z.properties.id===id);
          if(poi) p.onPoiPress(poi);
        }
        break;
      }
      case 'tap': {
        if(typeof x!=='number'||typeof z!=='number'||!onPlan([x,z])) return;
        if(!p.onMapCoordinatePress) {p.onMapPress?.();return;}
        const [lng,lat]=fromSite(x,z);
        if(Number.isFinite(lng)&&Number.isFinite(lat)) p.onMapCoordinatePress({lat,lng});
        break;
      }
    }
  },[attach,current,send,fail,sync]);
  return {receive,fail,reset};
}
