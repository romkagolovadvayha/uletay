import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

const result = await build({entryPoints:['src/api/artistWishesStore.ts'],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{
  name:'wishes-test',setup(api){
    api.onResolve({filter:/^(?:@react-native-async-storage\/async-storage|\.\/apiFetch)$/},({path})=>({path,namespace:'wishes-test'}));
    api.onLoad({filter:/.*/,namespace:'wishes-test'},({path})=>({contents:path==='./apiFetch'?'export const apiFetch=()=>{throw new Error("Unexpected real API request")};':'export default {getItem:async()=>null,setItem:async()=>{}};'}));
  },
}]});
const module={exports:{}};
runInNewContext(result.outputFiles[0].text,{module,exports:module.exports,console,Error,TypeError});
const {createArtistWishesStore,WISHES_CACHE_KEY}=module.exports;
const year=2027;
const feed={year,updatedAt:'2026-11-30T00:00:00Z',sources:[],artists:[
  {id:'a',name:'Первый',imageUrl:'',confirmed:false,votes:2,communityRequests:8,support:10},
  {id:'b',name:'Второй',imageUrl:'',confirmed:false,votes:0,communityRequests:4,support:4},
]};
const user=(id=1,bearer='first')=>({user:{id},bearer,csrf:'test'});
const vote=(artistId,voted,votes,communityRequests)=>({artistId,voted,votes,communityRequests,support:votes+communityRequests});
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
const flush=async()=>{for(let index=0;index<12;index++)await new Promise(resolve=>setImmediate(resolve));};
function fixture({cached=null,storageRead}={}){
  let time=1_000_000,respond;
  const values=new Map(cached?[[WISHES_CACHE_KEY+year,JSON.stringify(cached)]]:[]),calls=[],writes=[];
  respond=(path)=>path.startsWith('/wishes/mine')?Response.json({artistIds:[]}):Response.json(feed);
  const store=createArtistWishesStore({now:()=>time,readSync:key=>values.get(key)||null,storage:{getItem:storageRead|| (async key=>values.get(key)||null),setItem:async(key,value)=>{values.set(key,value);writes.push(JSON.parse(value));}},request:async(path,init)=>{calls.push({path,init,body:init.body?JSON.parse(init.body):null});return respond(path,init);}});
  return{store,calls,values,writes,respond:fn=>{respond=fn;},advance:()=>{time+=31_000;},state:()=>store.getSnapshot(year),votes:()=>calls.filter(call=>call.path==='/wishes/vote'),load:async(account=user())=>{store.setSession(account);await store.refresh(year);await flush();}};
}
const count=(f,id='a')=>f.state().feed.artists.find(artist=>artist.id===id).support;
const checks=[];
async function check(name,test){await test();checks.push(name);console.log('PASS '+name);}

await check('Preload fetches public totals and personal votes in parallel and deduplicates callers',async()=>{
  const f=fixture(),publicFeed=deferred(),mine=deferred();
  f.respond(path=>path.startsWith('/wishes/mine')?mine.promise:publicFeed.promise);
  const loading=f.store.refresh(year);f.store.setSession(user());const second=f.store.refresh(year);
  assert.equal(f.calls.filter(call=>call.path.startsWith('/wishes?')).length,1);
  assert.equal(f.calls.filter(call=>call.path.startsWith('/wishes/mine')).length,1,'Private preload starts before the public feed finishes');
  mine.resolve(Response.json({artistIds:['a']}));await flush();assert(f.state().mine.has('a'));
  publicFeed.resolve(Response.json(feed));await Promise.all([loading,second]);assert.equal(count(f),10);
  const calls=f.calls.length;await f.store.refresh(year);assert.equal(f.calls.length,calls,'Opening a preloaded screen needs no fresh request');
});
await check('An optimistic vote updates the heart and total synchronously, without persisting a draft',async()=>{
  const f=fixture();await f.load();const reply=deferred();f.respond(()=>reply.promise);
  assert.equal(f.store.toggle(year,'a'),true);assert(f.state().mine.has('a'));assert.equal(count(f),11);assert(f.state().pending.has('a'));
  assert.equal(f.writes.at(-1).feed.artists[0].support,10,'Only confirmed totals reach disk');
  reply.resolve(Response.json(vote('a',true,3,8)));await flush();assert.equal(f.state().pending.size,0);assert.equal(count(f),11);
  assert.equal(f.writes.at(-1).feed.artists[0].support,11);assert.deepEqual(Object.keys(f.writes.at(-1)).sort(),['feed','fetchedAt']);
  assert(!JSON.stringify(f.writes).includes('bearer'));
});
await check('Fast add/remove stays responsive and serializes writes without a stale-response flicker',async()=>{
  const f=fixture();await f.load();const replies=[];
  f.respond(()=>{const reply=deferred();replies.push(reply);return reply.promise;});
  f.store.toggle(year,'a');f.store.toggle(year,'a');assert.equal(count(f),10);assert(!f.state().mine.has('a'));assert.equal(f.votes().length,1);
  const states=[];const stop=f.store.subscribe(()=>states.push({voted:f.state().mine.has('a'),count:count(f)}));
  replies[0].resolve(Response.json(vote('a',true,3,8)));await flush();assert.equal(f.votes().length,2);assert.equal(f.votes()[1].body.voted,false);
  assert.equal(count(f),10);assert(!f.state().mine.has('a'));assert(states.every(state=>!state.voted&&state.count===10));
  replies[1].resolve(Response.json(vote('a',false,2,8)));await flush();assert.equal(f.state().pending.size,0);assert.equal(count(f),10);stop();
});
await check('A triple toggle coalesces to the latest intent and different artists save independently',async()=>{
  const f=fixture();await f.load();const replies=[];f.respond((_path,init)=>{const reply=deferred();replies.push({reply,body:JSON.parse(init.body)});return reply.promise;});
  f.store.toggle(year,'a');f.store.toggle(year,'a');f.store.toggle(year,'a');f.store.toggle(year,'b');
  assert.equal(f.votes().length,2);assert.equal(count(f),11);assert.equal(count(f,'b'),5);
  replies[1].reply.resolve(Response.json(vote('b',true,1,4)));await flush();assert(f.state().mine.has('b'));
  replies[0].reply.resolve(Response.json(vote('a',true,3,8)));await flush();assert.equal(f.votes().length,2);assert.equal(f.state().pending.size,0);
});
await check('A failed save rolls back only that artist and a retry can succeed',async()=>{
  const f=fixture();await f.load();const a=deferred(),b=deferred();f.respond((_path,init)=>JSON.parse(init.body).artistId==='a'?a.promise:b.promise);
  f.store.toggle(year,'a');f.store.toggle(year,'b');b.resolve(Response.json(vote('b',true,1,4)));a.resolve(Response.json({error:'Попробуйте позже'},{status:503}));await flush();
  assert(!f.state().mine.has('a'));assert.equal(count(f),10);assert(f.state().mine.has('b'));assert.equal(count(f,'b'),5);assert(f.state().error);
  f.respond(()=>Response.json(vote('a',true,3,8)));f.store.toggle(year,'a');assert.equal(f.state().error,null);await flush();assert(f.state().mine.has('a'));
});
await check('Failed removal restores the last confirmed vote rather than the original page snapshot',async()=>{
  const f=fixture();await f.load();f.respond(()=>Response.json(vote('a',true,3,8)));f.store.toggle(year,'a');await flush();
  const failed=deferred();f.respond(()=>failed.promise);f.store.toggle(year,'a');assert.equal(count(f),10);
  failed.reject(new TypeError('offline'));await flush();assert(f.state().mine.has('a'));assert.equal(count(f),11);assert(f.state().error);
});
await check('Late polling responses cannot undo a vote after the save has already completed',async()=>{
  const f=fixture();await f.load();f.advance();const oldFeed=deferred(),oldMine=deferred();
  f.respond(path=>path==='/wishes/vote'?Response.json(vote('a',true,3,8)):path.startsWith('/wishes/mine')?oldMine.promise:oldFeed.promise);
  const refreshing=f.store.refresh(year);f.store.toggle(year,'a');await flush();assert.equal(count(f),11);
  oldFeed.resolve(Response.json(feed));oldMine.resolve(Response.json({artistIds:[]}));await refreshing;assert(f.state().mine.has('a'));assert.equal(count(f),11);
});
await check('User switches and logout discard private votes and ignore previous-account responses',async()=>{
  const f=fixture();await f.load();const oldReply=deferred();f.respond(path=>path==='/wishes/vote'?oldReply.promise:Response.json({artistIds:['b']}));
  f.store.toggle(year,'a');f.store.setSession(user(2,'second'));assert(!f.state().mine.has('a'));await flush();assert(f.state().mine.has('b'));
  oldReply.resolve(Response.json(vote('a',true,3,8)));await flush();assert(!f.state().mine.has('a'));assert(f.state().mine.has('b'));
  f.store.setSession(null);assert.equal(f.state().mine.size,0);assert.equal(f.store.toggle(year,'a'),null);
});
await check('Old private preloads cannot leak into a new account',async()=>{
  const f=fixture(),first=deferred();f.store.getSnapshot(year);
  f.respond((path,init)=>path.startsWith('/wishes/mine')?(init.headers.Authorization==='Bearer first'?first.promise:Response.json({artistIds:['b']})):Response.json(feed));
  f.store.setSession(user());await flush();f.store.setSession(user(2,'second'));await flush();assert(f.state().mine.has('b'));
  first.resolve(Response.json({artistIds:['a']}));await flush();assert.deepEqual([...f.state().mine],['b']);
});
await check('Renewed credentials replace stale private requests and queued writes use the new session',async()=>{
  const f=fixture(),oldMine=deferred();f.store.getSnapshot(year);
  f.respond((path,init)=>path.startsWith('/wishes/mine')?(init.headers.Authorization==='Bearer first'?oldMine.promise:Response.json({artistIds:['b']})):Response.json(feed));
  f.store.setSession(user());await flush();f.store.setSession(user(1,'renewed'));await flush();assert(f.state().mine.has('b'));
  oldMine.resolve(Response.json({error:'Expired'},{status:401}));await flush();assert.equal(f.state().authRequired,false);assert(f.state().mine.has('b'));
  const first=deferred();let calls=0;
  f.respond((_path,init)=>{calls++;if(calls===1)return first.promise;assert.equal(init.headers.Authorization,'Bearer newest');return Response.json(vote('a',false,0,10));});
  f.store.toggle(year,'a');f.store.toggle(year,'a');f.store.setSession(user(1,'newest'));
  first.resolve(Response.json(vote('a',true,1,10)));await flush();assert.equal(calls,2);assert(!f.state().mine.has('a'));assert.equal(f.state().pending.size,0);
});
await check('Cached lists hydrate before network, stay available offline, and reject corrupt/wrong-year data',async()=>{
  const cached={feed,fetchedAt:1};const f=fixture({cached});assert.equal(count(f),10);f.respond(()=>Promise.reject(new TypeError('offline')));await f.store.refresh(year);assert.equal(count(f),10);
  for(const raw of ['bad','null',JSON.stringify({feed:{...feed,year:2026},fetchedAt:1})]){
    const cache=createArtistWishesStore({readSync:()=>raw,storage:{getItem:async()=>null,setItem:async()=>{}},request:async()=>Response.json(feed)});
    assert.equal(cache.getSnapshot(year).feed,null);
  }
});
await check('Slow disk hydration cannot replace a newer network result',async()=>{
  const disk=deferred(),f=fixture({storageRead:()=>disk.promise});const fresh={...feed,artists:feed.artists.map(artist=>({...artist,support:artist.support+5}))};
  f.respond(()=>Response.json(fresh));const refreshing=f.store.refresh(year);await flush();assert.equal(count(f),15);
  disk.resolve(JSON.stringify({feed,fetchedAt:1}));await refreshing;assert.equal(count(f),15);
});
await check('Authentication failures roll back and ask for login; leaving a screen does not cancel a save',async()=>{
  const f=fixture();await f.load();f.respond(()=>Response.json({error:'Войдите ещё раз'},{status:401}));f.store.toggle(year,'a');await flush();assert(f.state().authRequired);assert(!f.state().mine.has('a'));
  f.store.setSession(user(1,'renewed'));f.respond(()=>Response.json(vote('a',true,3,8)));const stop=f.store.subscribe(()=>{});f.store.toggle(year,'a');stop();await flush();assert(f.state().mine.has('a'));assert.equal(f.state().pending.size,0);
});
console.log(`Artist wishes store: ${checks.length} scenarios passed; no external requests sent.`);
