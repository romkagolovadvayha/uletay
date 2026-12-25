import type { FestivalMapConfig, MapZonesGeoJson } from '../../types/map';
import { buildSceneImages } from './map-scene';
import { sitePoint } from './siteData';

type Send = (message: {type:string;[key:string]:unknown})=>void;

// Optional artwork uploaded by the organiser is fetched by the app. The
// sandbox itself remains offline and never gets URLs or access to cookies.
export function sendSiteImages(config:FestivalMapConfig, zones:MapZonesGeoJson|undefined,
  resolve:(path?:string)=>string|undefined, send:Send) {
  const controller = new AbortController();
  const {signal} = controller;
  const media = buildSceneImages(config,zones?.features.filter(zone =>
    zone.properties.zoneType !== 'trade' && !!zone.properties.fillImageUrl) ?? [],resolve);
  send({type:'clearImages'});
  for (const {url,coordinates,id,opacity} of media) {
    void fetch(url,{credentials:'omit',signal}).then(async response=>{
      if(!response.ok || signal.aborted) return;
      const blob=await response.blob();
      if(signal.aborted || !/^image\/(png|jpeg|webp|avif|gif)$/i.test(blob.type)) return;
      const reader=new FileReader();
      reader.onload=()=>{
        if(!signal.aborted && typeof reader.result==='string') {
          send({type:'image',id,opacity,points:coordinates.map(sitePoint),src:reader.result});
        }
      };
      reader.readAsDataURL(blob);
    }).catch(()=>{ /* A missing optional texture must not block the venue. */ });
  }
  return ()=>controller.abort();
}
