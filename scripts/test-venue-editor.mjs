import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createVenueTestHost } from './venue-test-host.mjs';
const require=createRequire(import.meta.url);
const {buildSiteData,resolveMapData}=require('../tmp/web-map-test.cjs');
const {mapZones:zones,mapPois:pois,mapPaths:paths}=resolveMapData({},'fallback');
const data=buildSiteData({zones,paths,pois,filter:'all'});
const html=readFileSync(require('./prepare-venue.cjs').prepareVenue(),'utf8');
const host=createVenueTestHost(html,{width:960,height:630});
const {cmd,draw,events,commands}=host;
await host.ready;
cmd({type:'site',data});cmd({type:'state',data:{mode:'2d',top:8,bottom:8}});
const tool=(tool,snap=false)=>cmd({type:'editor',tool,snap});
tool('select');draw();
const last=type=>events.findLast(m=>m.type===type);
const objects=last('objectCatalog').items;
const select=(ids,focus=false)=>{cmd({type:'selectObjects',ids,focus});draw();};
const edit=(action,value,field)=>{cmd({type:'editObjects',action,value,field});draw();};
const pose={dx:0,dz:0,angle:0,scale:1,lift:0};
const parts=(meshes,id)=>{
 const out=[];
 for(const m of meshes)m.userData.objects?.forEach((key,i)=>{
  if(key===id)out.push(Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16)));
 });
 return out;
};
const current=id=>parts(host.model.children,id);
const changes=()=>last('objectChanges').data;
const selected=()=>last('objectSelection').ids;
function screen(x,z){
 const p=new host.THREE.Vector3(x,0,z).project(host.camera);
 return [480*(1+p.x),315*(1-p.y)];
}
function pointer(type,[clientX,clientY],mod={}){
 commands[type]({type,pointerId:1,button:0,clientX,clientY,target:{closest:()=>null},preventDefault(){},...mod});draw();
}
function drag(a,b=a,mod={}){
 pointer('pointerdown',a,mod);pointer('pointermove',b,mod);pointer('pointerup',b,mod);
}
function key(key,code,mod={}){
 commands.keydown({key,code,preventDefault(){},...mod});draw();
}
const byKind=kind=>objects.filter(item=>item.category===kind);
assert.equal(new Set(objects.map(t=>t.id)).size,objects.length);
assert.ok(objects.length>24000&&objects.length<30000);
assert.equal(byKind('stage').length,3);
assert.ok(host.model.children.every(m=>!m.userData.objects?.includes(0)),'A prop is missing a selectable ID');
const stage=byKind('stage')[0],original=current(stage.id);
assert.ok(original.length>300,'Stage should be one complete object');
const [a,b]=byKind('toilet'),a0=current(a.id),b0=current(b.id);
const order=(a,b)=>a-b;
const check=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' vs '+b);
const at=(item,change=pose)=>screen(item.x+change.dx,item.z+change.dz);
select([a.id],true);
assert.deepEqual(selected(),[a.id]);
drag(at(b),at(b),{ctrlKey:true});
assert.deepEqual(selected(),[a.id,b.id]);
drag(at(b),at(b),{metaKey:true});
assert.deepEqual(selected(),[a.id]);
drag(at(b),at(b),{ctrlKey:true});
const start=at(a),end=[start[0]+68,start[1]+44];
pointer('pointerdown',start);pointer('pointermove',end);
assert.notDeepEqual(current(a.id),a0);
assert.equal(last('objectChanges'),undefined,'Pointer motion must not flood history');
key('Escape','Escape');
assert.deepEqual(current(a.id),a0);
assert.deepEqual(current(b.id),b0);
drag(start,end,{shiftKey:true});
assert.deepEqual(Object.keys(changes()).map(Number).sort(order),[a.id,b.id]);
const da=changes()[a.id];
assert.ok(da.dx&&da.dz&&Number.isInteger(da.dx)&&Number.isInteger(da.dz));
assert.deepEqual(da,changes()[b.id]);
assert.equal(events.filter(m=>m.type==='objectChanges').length,1);
edit('rotate',90);
const ax=current(a.id)[0],bx=current(b.id)[0];
check(bx[12]-ax[12],-(b0[0][14]-a0[0][14]));
check(bx[14]-ax[14],b0[0][12]-a0[0][12]);
tool('scale');drag([70,70],[190,70]);
assert.equal(changes()[a.id].scale,2);
check(current(b.id)[0][12]-current(a.id)[0][12],(bx[12]-ax[12])*2);
edit('hide');assert.equal(changes()[a.id].hidden,true);
assert.equal(current(a.id)[0][0],0);
edit('show');assert.ok(!changes()[b.id].hidden);
edit('reset');
assert.deepEqual(changes(),{});assert.deepEqual(current(a.id),a0);assert.deepEqual(current(b.id),b0);
tool('box');
const pt=at(a),pt2=at(b);
drag([pt[0]-5,pt2[1]-5],[pt2[0]+5,pt[1]+5]);
assert.deepEqual(selected().sort(order),[a.id,b.id]);
key('ArrowRight','ArrowRight');
assert.ok(changes()[a.id].dx>0);
key('z','KeyZ',{ctrlKey:true});assert.equal(last('history').redo,false);
key('z','KeyZ',{metaKey:true,shiftKey:true});assert.equal(last('history').redo,true);
cmd({type:'objects',data:{}});draw();assert.deepEqual(current(a.id),a0);

select([stage.id],true);
tool('rotate');drag([120,90],[165,90]);
assert.equal(changes()[stage.id].angle,45);
edit('set',1.25,'scale');edit('set',3,'lift');edit('set',25,'dx');
const saved=changes();
assert.deepEqual(saved[stage.id],{...pose,scale:1.25,lift:3,dx:25,angle:45});
const moved=current(stage.id);
assert.equal(moved.length,original.length);
for(let i=0;i<original.length;i++){
 const x=original[i][12]-stage.x,z=original[i][14]-stage.z;
 check(moved[i][12],stage.x+25+(x-z)*1.25*Math.SQRT1_2);
 check(moved[i][14],stage.z+(x+z)*1.25*Math.SQRT1_2);
}
const tent=byKind('camping').find(t=>t.x>500&&t.z>270);
const tent0=current(tent.id);
cmd({type:'objects',data:{...saved,[tent.id]:{...pose,dx:-10,dz:9}}});draw();
for(const level of ['overview','close']){
 const t=parts(host.model.userData[level],tent.id)[0];
 check(t[12],tent0[0][12]-10);check(t[14],tent0[0][14]+9);
}
cmd({type:'home'});draw();cmd({type:'objects',data:{}});draw();
assert.deepEqual(current(stage.id),original);
assert.deepEqual(current(tent.id),tent0);

// Loading the saved draft into a separate visitor instance needs no editor.
const viewer=createVenueTestHost(html);
await viewer.ready;
viewer.cmd({type:'site',data});
viewer.cmd({type:'objects',data:saved});
viewer.cmd({type:'state',data:{mode:'3d'}});
viewer.draw();
assert.deepEqual(parts(viewer.model.children,stage.id),moved);
assert.equal(viewer.events.some(e=>e.type==='objectCatalog'),false);
assert.equal(viewer.events.at(-1).type,'drawn');
console.log('3D editor passed:',objects.length,'objects, Ctrl/Cmd, marquee, group pivot, snap, cancel, reset, visibility, both detail levels and visitor replay.');
