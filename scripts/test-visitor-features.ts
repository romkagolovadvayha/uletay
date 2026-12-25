import { artistFavorites } from '../src/utils/artistSlots';
import { getHeadlinerDisplayAlternateNames } from '../src/utils/headlinerGroups';
import assert from 'node:assert/strict';
import { comparePlan, encodePlan, planPages } from '../src/utils/sharePlan';
import { findFood, minMenuPrice } from '../src/utils/foodCourtHelpers';
import { festivalRecapLinks, visitorNews } from '../src/utils/visitorNews';
import type { ProgramEvent } from '../src/components/programEvents';
import type { FoodCourtVendor } from '../src/types';

const bearwolf = { name: 'Bearwolf', alternateNames: ['Bearwlof', 'BEARWOLF', 'Bear Wolf', 'Беарвульф', 'БЕАРВУЛЬФ'] };
assert.deepEqual(getHeadlinerDisplayAlternateNames(bearwolf), ['Беарвульф']);
assert.equal(bearwolf.alternateNames[0], 'Bearwlof', 'Search aliases are preserved');
assert.deepEqual(getHeadlinerDisplayAlternateNames({ name: 'СТИГМАТА / STIGMATA', alternateNames: ['STIGMATA', 'Стигмата'] }), []);
assert.deepEqual(getHeadlinerDisplayAlternateNames({ name: 'Bardak', alternateNames: ['Бардак'] }), ['Бардак']);
const date = '2027-07-09';
const slot = { date,startTime:'18:30',endTime:'19:30',place:'Западная' };
const show:ProgramEvent = {...slot,id:'имя,с % / +',key:'performance:имя',artist:'Артист',stageId:'west',
  headlinerId:'artist',kind:'performance',saved:true,day:date,search:''};
const meeting:ProgramEvent = {...show,kind:'autograph',saved:false,key:'autograph:имя'};
const alias = 'hl-стигмата-stigmata';
const artistIndex = artistFavorites(
  [{id:alias}, {id:'hl-stigmata'}, {id:'guest',linkedHeadlinerIds:[alias]}, {id:'other'}],
  [{...show,id:'set-18:30',headlinerId:'hl-stigmata'}, {...show,id:'guest',headlinerId:'guest'},
    {...meeting,id:'guest',headlinerId:'guest'}, {...show,id:'other',headlinerId:'other'}],
);
const earlier = ['food:guest', 'auto:guest'];
const byArtist = artistIndex.update(earlier, 'artist:' + alias, true);
const byShow = artistIndex.update(earlier, 'perf:set-18:30', true);
assert.deepEqual(byArtist, byShow);
const combined = artistIndex.expand(byShow);
for (const key of ['artist:' + alias, 'artist:hl-stigmata', 'artist:guest', 'perf:set-18:30', 'perf:guest']) {
  assert.ok(combined.has(key), key);
  assert.deepEqual(artistIndex.update(byShow, key, false), earlier);
}
assert.ok(!combined.has('perf:other'));
assert.deepEqual(artistIndex.update([...earlier, 'artist:' + alias, 'perf:set-18:30'], 'perf:guest', false), earlier);
assert.ok(!artistIndex.expand(['auto:guest']).has('artist:guest'));
assert.ok(!artistIndex.expand(['perf:guest']).has('auto:guest'));
const token = encodePlan(2027,[show,meeting]);
const url = new URL('https://example.test/schedule?view=plan&compare='+encodeURIComponent(token));
assert.deepEqual(comparePlan([show,meeting],2027,url.searchParams.get('compare')),
  {common:[show],friend:[show,meeting],unavailable:0});
assert.equal(comparePlan([show],2026,token),undefined);
assert.equal(comparePlan([show],2027,'2027,xyz'),undefined);
assert.equal(comparePlan([show],2027,token)?.unavailable,1);
assert.equal(comparePlan([meeting],2027,encodePlan(2027,[show]))?.friend.length,0);
assert.equal(comparePlan([],2027,'2027,p1')?.unavailable,1);
assert.deepEqual(planPages([...Array(10).fill(show),{...meeting,day:'2027-07-10'}]).map(page=>page.length),[8,2,1]);
const cafe:FoodCourtVendor={id:'1',name:'Кофейня',category:'drinks',description:'Кофе и выпечка',
  location:'',distance:'',hours:'',priceFrom:'от 100 ₽',imageTint:'#222',
  menu:[{title:'Меню',items:[{name:'Чай',price:'100 ₽'},{name:'Капучино',price:'250 / 400 ₽'}]}]};
assert.equal(minMenuPrice('1 500 — 2 000 ₽'),1500);
assert.equal(minMenuPrice(''),Infinity);
assert.equal(findFood([cafe],'all',' капучино ',200).length,0);
assert.equal(findFood([cafe],'all','КАПУЧИНО',250)[0].dish?.name,'Капучино');
assert.equal(findFood([cafe],'hot','чай',0).length,0);
assert.equal(findFood([cafe],'drinks','',200)[0].dish?.name,'Чай');
assert.equal(findFood([cafe],'all','кофейня',200)[0].vendor.id,'1');
const news = {id:'news',body:'новость',title:'Новости',url:'/',createdAt:new Date().toISOString()};
const change = {...show, previous:slot,current:{...slot,place:'Южная',startTime:'18:45'},changedAt:15};
const rows=visitorNews([change],[news],[news]);
assert.equal(rows.length,2);
assert.match(rows[0].body,/18:30.*Западная.*→.*18:45.*Южная/);
assert.equal(rows[0].url,'/schedule?view=plan');
const rules=[{id:'publication-2027',label:'Улетай',blocks:[]},{id:'photos',label:'Фото',blocks:[
  {title:'Фотоотчёт',link:{label:'Смотреть',url:'https://example.test/fest'}},
  {title:'Итоги фестиваля 2026',link:{label:'Читать',url:'https://example.test/old'}},
  {title:'Фотоальбом',link:{label:'Смотреть',url:'javascript:1'}},
]}];
assert.equal(festivalRecapLinks(rules,2027).length,1);
assert.equal(festivalRecapLinks(rules,2026).length,0);
console.log('Visitor checks passed: shared artist favorites, plan sharing, comparison, poster pages, menu budgets, schedule changes and recap links');
