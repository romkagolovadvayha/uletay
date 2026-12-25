import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createVenueTestHost } from './venue-test-host.mjs';
const require=createRequire(import.meta.url);
const {buildSiteData,resolveMapData}=require('../tmp/web-map-test.cjs');
const map=resolveMapData({},'fallback');
const site=filter=>buildSiteData({zones:map.mapZones,pois:map.mapPois,paths:map.mapPaths,filter});
const html=readFileSync(require('./prepare-venue.cjs').prepareVenue(),'utf8');
const unavailable=createVenueTestHost(html,{webgl:false});
await unavailable.ready;
assert.deepEqual(unavailable.events.map(e=>e.type),['error']);
// The festival can run past midnight. Its map must keep the same daylight
// on a cold start and after the app returns to the foreground.
let time = '2027-07-10T00:30:00+04:00';
class VenueClock extends Date {
  constructor() { super(time); }
  static now() { return Date.parse(time); }
}
const host=createVenueTestHost(html,{clock:VenueClock});
const {nodes,events,commands,visible,cmd,draw,resize,ready,badges}=host;
await ready;
assert.deepEqual(events.map(e=>e.type),['ready']);
cmd({type:'site',data:site('all')});
cmd({type:'state',data:{top:116,bottom:175,mode:'3d'}});
draw();
function assertDaylight() {
  assert.equal(host.scene.background.getHex(),0xd1e4ed);
  assert.equal(host.scene.fog.color.getHex(),0xd6e7eb);
  assert.equal(host.scene.children.find(m=>m.isDirectionalLight).intensity,2.17);
  assert.equal(host.scene.children.find(m=>m.isHemisphereLight).intensity,1.62);
  assert.ok(!host.scene.children.some(m=>m.isPointLight && m.visible));
}
assertDaylight();
assert.ok(!nodes.field.hidden);
assert.equal(events.at(-1).type,'drawn');
assert.ok(visible().some(n=>n['aria-label']==='Сцена РЕН ТВ'));
const meshes=host.model.children;
const original=meshes.map(m=>[m.material,m.material.color.getHex()]);
const home=host.camera.position.clone();
for(const category of ['toilet','medical','water','shower','foodcourt','parking','stage','camping','comfort','entrance','autocamp']){
  const subset=site(category);
  cmd({type:'site',data:subset});draw();
  assert.ok(host.camera.position.equals(home),'Category changed the viewpoint');
  assert.ok(meshes.some(m=>m.userData.filter===category),'Missing '+category+' meshes');
  meshes.forEach((m,i)=>{
    if(m.userData.filter===category)assert.equal(m.material.emissive.getHex(),0xffc800,category);
    else assert.equal(m.material,original[i][0],category);
  });
  assert.ok(meshes.some((m,i)=>m.material.color.getHex()!==original[i][1]),'No dimming');
  if(category==='toilet'){
    assert.equal(subset.places.length,19);
    assert.ok(visible().length>10&&visible().every(n=>n.className==='target'),'Unexpected callouts');
    visible()[0].handlers.click();
    assert.equal(events.at(-1).type,'place');
  }
}
cmd({type:'site',data:site('all')});draw();
meshes.forEach((m,i)=>{
  assert.equal(m.material,original[i][0]);
  assert.equal(m.material.color.getHex(),original[i][1]);
});
// Count submitted triangles with Three's actual camera and frustum. This
// models per-frame geometry and draw calls, not GPU timings.
function frameCost() {
  const camera=host.camera;
  const matrix=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
  const frustum=new host.THREE.Frustum().setFromProjectionMatrix(matrix);
  let triangles=0,calls=0;
  for(const mesh of meshes){
    if(!mesh.visible||!frustum.intersectsObject(mesh))continue;
    const geo=mesh.geometry;
    triangles+=(geo.index?.count??geo.attributes.position.count)*(mesh.isInstancedMesh?mesh.count:1)/3;
    calls++;
  }
  return {triangles,calls};
}
const ids=()=>meshes.flatMap(m=>m.userData.objects??[]).sort((a,b)=>a-b);
const tent=()=>meshes.find(m=>m.userData.filter==='camping'&&m.geometry.userData.distant);
cmd({type:'state',data:{mode:'3d',top:64,bottom:86}});draw();
const overviewCost=frameCost(),overviewIds=ids();
assert.ok(overviewCost.triangles<450000&&overviewCost.calls<235,'Overview is too expensive');
assert.ok(!tent(),'Overview still draws the full tent profile');
cmd({type:'site',data:site('camping')});
cmd({type:'focus',x:481.83,z:371.43,zoom:20});draw();
const detailCost=frameCost();
assert.ok(detailCost.triangles<70000&&detailCost.calls<40,'Too many distant tiles on close-up');
assert.deepEqual(ids(),overviewIds,'Zoom changed the set of selectable objects');
assert.equal(tent().material.emissive.getHex(),0xffc800,'Zoom lost the camping filter');
cmd({type:'site',data:site('all')});
cmd({type:'focus',x:529.4,z:692.06,zoom:20});draw();
const foodCost=frameCost();
assert.ok(foodCost.triangles<70000&&foodCost.calls<45);
assert.notEqual(tent().material.emissive.getHex(),0xffc800,'Stale tint on detailed tiles');
cmd({type:'home'});draw();
assert.deepEqual(frameCost(),overviewCost,'Overview did not return to its light profile');
assert.deepEqual(ids(),overviewIds);
console.log('Triangles / draws, 390×686', {overviewCost,detailCost,foodCost});
const beforePause=host.frames;
cmd({type:'activity',active:false});
cmd({type:'focus',x:481.83,z:371.43,zoom:20});draw();
assert.equal(host.frames,beforePause,'Hidden venue rendered a frame');
time='2027-07-10T12:00:00+04:00';
cmd({type:'activity',active:true});draw();
assertDaylight();
assert.equal(host.frames,beforePause+1);
assert.deepEqual(frameCost(),detailCost);
cmd({type:'state',data:{top:116,bottom:175,mode:'3d'}});
cmd({type:'home'});draw();

// Simulate a real pointer tap above a model, not a click on a CMS label.
const selection=host.scene.children.find(m=>m.name==='Выбранный объект');
// WebGL can spend fewer pixels on motion without resizing the route overlay.
const ratios=()=>host.buffers.map(b=>b.ratio);
const finger=(pointerId,x,y)=>({pointerId,button:0,type:'pointerup',target:{closest:()=>null},clientX:x,clientY:y});
assert.deepEqual(ratios(),[1.6]);
commands.pointerdown(finger(1,190,300));
commands.pointermove(finger(1,150,300));draw();
commands.pointermove(finger(1,140,315));draw();
commands.pointerdown(finger(2,230,300));
commands.pointermove(finger(2,260,340));draw();
commands.pointerup(finger(2,260,340));draw();
assert.deepEqual([nodes.paths.width,nodes.paths.height],[780,1372]);
assert.deepEqual(ratios(),[1.6,1.1],'Resized on every motion frame');
commands.pointerup(finger(1,140,315));draw();
assert.deepEqual(ratios(),[1.6,1.1,1.6]);
host.reducedMotion.matches=false;
cmd({type:'home'});draw(1016);
assert.equal(host.buffers.at(-1).ratio,1.1);
for(let step=1;step<=60;step++)draw(1016+step*32);
assert.deepEqual(ratios().slice(-2),[1.1,1.6],'Animated zoom never settled');
host.reducedMotion.matches=true;
const all=site('all');
const resultIds=new Set();
for(const kind of ['camping','parking','foodcourt','toilet','water','medical','shower']){
  const near=all.places.find(t=>t.category===kind||t.icon===kind);
  const positions=[];
  for(const mesh of meshes.filter(m=>m.userData.filter===kind)){
    const a=mesh.instanceMatrix.array;
    mesh.userData.objects.forEach((id,i)=>{
      // Aim at a solid body or roof. Vertical signboards are edge-on to this camera.
      const j=i*16;
      if(Math.abs(a[j]*a[j+10]-a[j+2]*a[j+8])<.8||mesh.geometry.type==='PlaneGeometry')return;
      const x=a[j+12],z=a[j+14];
      positions.push({id,x,z,d:Math.hypot(near.x-x,near.z-z)});
    });
  }
  positions.sort((a,b)=>a.d-b.d);
  const seen=new Set();
  const unique=positions.filter(p=>{
    if(!p.id||p.d>=40||seen.has(p.id))return false;
    seen.add(p.id);return true;
  });
  const samples=unique.slice(0,['parking','camping','foodcourt'].includes(kind)?2:1);
  assert.ok(samples.length,kind);
  for(const p of samples){
    cmd({type:'state',data:{mode:'2d',top:0,bottom:0}});
    cmd({type:'focus',x:p.x,z:p.z,zoom:20});draw();
    assert.equal(selection.children.length,0);
    const e={target:{closest:()=>null},pointerId:1,type:'pointerup',button:0,clientX:195,clientY:343};
    if(!resultIds.size){
      const before=events.length;
      commands.pointerdown(e);commands.pointerup(e);draw();
      assert.ok(selection.children.length,'The first tap had no immediate preview');
      commands.pointerdown(e);commands.pointerup(e);draw();
      assert.equal(selection.children.length,0,'Double tap left an object highlighted');
      commands.wheel({...e,preventDefault(){},deltaY:-60});draw();
      assert.equal(host.buffers.at(-1).ratio,1.1);
      await new Promise(resolve=>setTimeout(resolve,285));draw();
      assert.equal(host.buffers.at(-1).ratio,1.6);
      assert.deepEqual(events.slice(before).map(e=>e.type),['interact','interact'],'Double tap opened a card');
      cmd({type:'focus',x:p.x,z:p.z,zoom:20});draw();
      commands.pointerdown(e);commands.pointerup(e);draw();
      cmd({type:'activity',active:false});
      cmd({type:'activity',active:true});draw();
      assert.equal(selection.children.length,0,'Stale tap preview after resuming');
    }
    const before=events.length;
    commands.pointerdown(e);commands.pointerup(e);draw();
    assert.equal(before,events.length,'Sent place before double-tap window closed');
    assert.deepEqual([...new Set(selection.children.map(m=>m.userData.selectedId))],[p.id],'Wrong tap preview for '+kind);
    await new Promise(resolve=>setTimeout(resolve,285));
    assert.equal(events.length,before+1,'A cancelled tap triggered a delayed card');
    const msg=events.at(-1);
    assert.equal(msg.type,'place','No place returned for '+kind);
    assert.ok(Number.isFinite(msg.x)&&Number.isFinite(msg.z),'Missing ray hit for '+kind);
    cmd({type:'state',data:{[msg.kind]:msg.id,mode:'2d',top:0,bottom:0}});draw();
    const ids=new Set(selection.children.map(m=>m.userData.selectedId));
    assert.deepEqual([...ids],[p.id],'Highlighted a neighbour or a whole '+kind+' batch');
    assert.ok(!resultIds.has(p.id));resultIds.add(p.id);
    const count=meshes.reduce((n,m)=>n+(m.userData.objects?.filter(id=>id===p.id).length??0),0);
    assert.equal(selection.children.reduce((n,m)=>n+m.count,0),count,'Missing object parts for '+kind);
  }
}
console.log('Verified '+resultIds.size+' individual 3D objects by raycasting.');
cmd({type:'state',data:{mode:'2d'}});draw();
const camp=site('autocamp');
cmd({type:'site',data:camp});
const cells=camp.places.filter(p=>p.number);
const groupOf=p=>p.group??'A1–A12';
const ranges=new Set(cells.map(groupOf));
assert.equal(ranges.size,16);
assert.equal(cells.length,308);
const sizes=[[320,568],[360,640],[375,667],[393,852],[430,932],[568,320],[740,360],[810,390],[1000,720],[1200,920],[390,686]];
for(const [w,h] of sizes){
  resize(w,h);
  const top=64,bottom=w>=900?10:86;
  const fit=(pitchGroup,cells)=>{
    cmd({type:'state',data:{pitchGroup,mode:'2d',top,bottom}});
    cmd({type:'fit',points:cells.flatMap(p=>p.parts.flat(2))});draw();
  };
  for(const group of ranges){
    fit('all',cells);
    const rows=visible().filter(p=>p['aria-label'].startsWith('Ряд '));
    assert.equal(rows.length,ranges.size,'Missing row at '+w+'×'+h);
    const pitches=cells.filter(p=>groupOf(p)===group);
    const id=group.split('–')[0];
    rows.find(n=>n.dataset.place===id).handlers.click();
    assert.deepEqual(events.at(-1),{type:'group',id,kind:'group'});
    fit(id,pitches);
    const keys=new Set(visible().map(n=>n.dataset.place));
    for(const p of pitches)assert.ok(keys.has(p.id),'Missing '+p.name+' in '+group+' at '+w+'×'+h);
    assert.equal(keys.size,pitches.length);
    // Placing a car hides the toolbar. The chosen row must remain legible,
    // and tapping each label should still select its own ground coordinates.
    cmd({type:'state',data:{pitchGroup:id,mode:'2d',picking:true,top:66,bottom:76}});draw();
    const marks=new Map(visible().map(n=>[n.dataset.place,n]));
    for(const p of pitches){
      const mark=marks.get(p.id);
      assert.ok(mark,'Missing while picking '+p.name+' at '+w+'×'+h);
      const [x,y]=mark.style.transform.split('(')[1].split(',').map(parseFloat);
      const e={target:{closest:()=>null},pointerId:1,type:'pointerup',button:0,
        clientX:x+parseFloat(mark.style.width)/2,clientY:y+parseFloat(mark.style.height)/2};
      commands.pointerdown(e);commands.pointerup(e);
      const tap=events.at(-1);
      assert.ok(tap.type==='tap'&&Math.hypot(tap.x-p.x,tap.z-p.z)<.35,'Wrong saved pin for '+p.name);
    }
  }
  const sidePanel=h<=490,routeBottom=sidePanel?76:Math.min(h-176,370);
  const points=[[362,674],[395,1034],[444,1023]];
  cmd({type:'state',data:{mode:'2d',top:66,bottom:routeBottom,sidePanel,routes:[{kind:'walk',points}]}});
  cmd({type:'fit',points});draw();
  assert.deepEqual(badges.map(p=>p.text),['А','Б']);
  for(const {x,y} of badges)assert.ok(x>14&&x<(sidePanel?w*.52:w)-14&&y>80&&y<h-routeBottom-14,
    'Route endpoint obscured at '+w+'×'+h);
}
const pitch=cells.find(p=>p.number==='296');
cmd({type:'state',data:{pitchGroup:'267',mode:'2d',top:64,bottom:86}});
cmd({type:'fit',points:cells.filter(p=>p.group==='267–296').flatMap(p=>p.parts.flat(2))});draw();
visible().find(n=>n.dataset.place===pitch.id).handlers.click();
assert.deepEqual(events.at(-1),{type:'place',id:pitch.id,kind:'zone'});
cmd({type:'state',data:{picking:true,mode:'2d',top:0,bottom:0}});
cmd({type:'focus',x:pitch.x,z:pitch.z,zoom:18});draw();
const e={target:{closest:()=>null},pointerId:1,type:'pointerup',button:0,clientX:195,clientY:343};
commands.pointerdown(e);commands.pointerup(e);
assert.equal(events.at(-1).type,'tap');
assert.ok(Math.hypot(events.at(-1).x-pitch.x,events.at(-1).z-pitch.z)<.001);
console.log('3D scene and highlights: 16 ranges, all 308 labels across '+sizes.length+' viewports, native messaging and tap coordinates passed.');
