import React, {useEffect, useRef, useState} from 'react';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import { resolveMediaUrl } from '../config/api';
import type { PosterProps } from './PlanPoster';

async function drawPoster(canvas: HTMLCanvasElement, events: PosterProps['events'], year: number) {
  const pictures = await Promise.all(events.map(async event => {
    const src = resolveMediaUrl(event.imageUrl);
    if (!src) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = src;
    try {
      await Promise.race([image.decode(), new Promise(resolve=>setTimeout(resolve,4000))]);
      if (image.complete && image.naturalWidth) return image;
    } catch { /* Offline or no CORS. Use artist initials. */ }
  }));
  canvas.width = 1080;
  canvas.height = 386 + 212 * events.length;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const gradient = ctx.createLinearGradient(0,0,820,canvas.height);
  gradient.addColorStop(0,'#861b42');
  gradient.addColorStop(.52,'#320d22');
  gradient.addColorStop(1,'#1b101b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,canvas.width,canvas.height);
  const label = (text:string,x:number,y:number,font:string,color:string,width=950) => {
    ctx.fillStyle=color;
    ctx.font=font;
    ctx.fillText(text,x,y,width);
  };
  label('УЛЕТАЙ '+year+'     /     МОЙ ПЛАН',60,98,'bold 36px Montserrat, sans-serif','#ffda00');
  label(formatDayMonthLabel(events[0].day).toUpperCase(),58,214,'italic 900 100px FestivalDisplay, sans-serif','#fff');
  events.forEach((event,i) => {
    const y=276+i*212;
    ctx.fillStyle='rgba(255,255,255,.08)';
    ctx.beginPath();ctx.roundRect(46,y,988,190,32);ctx.fill();
    ctx.save();
    ctx.beginPath();ctx.roundRect(63,y+15,160,160,22);ctx.clip();
    const image = pictures[i];
    if (image) {
      const size=Math.min(image.width,image.height);
      ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,63,y+15,160,160);
    } else label(event.artist.slice(0,2),93,y+108,'bold 62px sans-serif','#ffda00',106);
    ctx.restore();
    label(event.artist.toUpperCase(),255,y+69,'italic 900 54px FestivalDisplay, sans-serif','#fff',740);
    label(event.startTime+'–'+event.endTime,255,y+117,'bold 33px Montserrat, sans-serif','#ffda00',740);
    label(event.place,255,y+158,'31px Montserrat, sans-serif','#f1dae5',740);
  });
  label('uletayapp.ru',58,canvas.height-50,'bold 30px Montserrat, sans-serif','#f8dce8');
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('No image')),'image/png'));
}

export function PlanPoster({events,year}: PosterProps) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [result,setResult]=useState<{key:string;file?:File}>();
  const signature=year+JSON.stringify(events.map(e=>[e.key,e.startTime,e.endTime,e.artist,e.place,e.day,e.imageUrl]));
  const file=result?.key===signature?result.file:undefined;
  const error=result?.key===signature && !result.file;
  useEffect(()=>{
    let active=true;
    const canvas=ref.current!;
    void drawPoster(canvas,events,year).then(blob=>{
      if(active)setResult({key:signature,file:new File([blob],'uletay-'+events[0].day+'.png',{type:'image/png'})});
    }).catch(()=>{if(active)setResult({key:signature});});
    return ()=>{active=false;};
    // The plan is rebuilt on every clock tick. Only redraw changed rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[signature,year]);
  const canShare=!!file && navigator.canShare?.({files:[file]});
  const send = async () => {
    if (!file) return;
    if (canShare) {
      try {await navigator.share({files:[file]});return;}
      catch(error){if((error as Error).name==='AbortError')return;}
    }
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download=file.name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  return <>
    <canvas ref={ref} role="img" aria-label={events.map(e=>e.artist+' '+e.startTime+' '+e.place).join(', ')}
      style={{width:'100%',borderRadius:18,display:file?'block':'none'}}/>
    {error ? <p role="alert">Не удалось создать картинку. Поделись ссылкой.</p> :
      <button className="fest-button" type="button" disabled={!file} onClick={()=>void send()}>{!file?'Готовим картинку…':canShare?'Отправить картинкой':'Скачать картинку'}</button>}
  </>;
}
