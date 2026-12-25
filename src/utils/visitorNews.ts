import type { FestivalNotification } from '../../shared/notification-feed';
import type { PlanChange, PlanSlot } from './planChanges';
import type { FestivalRulesTab } from '../types';
import { FESTIVAL_TIMEZONE, parseFestivalDateOnly } from './festivalTime';

const dayMonth=new Intl.DateTimeFormat('ru-RU',{timeZone:FESTIVAL_TIMEZONE,day:'numeric',month:'long'});

function slotTime(slot:PlanSlot) {
  return dayMonth.format(parseFestivalDateOnly(slot.date))+' · '+slot.startTime+'–'+slot.endTime+' · '+slot.place;
}
export function visitorNews(changes:PlanChange[], remote:FestivalNotification[], local:FestivalNotification[]) {
  const updates = changes.map(({key,artist,previous,current,changedAt})=>({
    id:'plan-'+key+'-'+changedAt,
    createdAt:new Date(changedAt).toISOString(),
    title:'Изменение в плане · '+artist,
    body:slotTime(previous)+' → '+slotTime(current),
    url:'/schedule?view=plan',
  }));
  const regular = [...new Map([...remote,...local].map(row=>[row.id,row])).values()]
    .sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  return [...updates,...regular].slice(0,100);
}

export function festivalRecapLinks(rules:FestivalRulesTab[],year:number) {
  if(rules[0]?.id!=='publication-'+year) return [];
  return rules.slice(1).flatMap(tab=>tab.blocks.flatMap(block=>{
    const title=[block.title,block.link?.label].join(' ');
    if(!block.link || !/фотоотч[её]т|фотоальбом|фотографии фестиваля|итоги фестиваля/i.test(title)) return [];
    if(title.match(/20\d{2}/g)?.some(match=>Number(match)!==year)) return [];
    try {
      const url=new URL(block.link.url);
      if(url.protocol!=='https:' || url.username || url.password) return [];
      return [{url:url.href,label:block.title?.trim() || block.link.label}];
    } catch {return [];}
  }));
}
