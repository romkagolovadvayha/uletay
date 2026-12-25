// Only a host that explicitly sends "editor" enables drafting. No network,
// saving or credentials are available inside the sandboxed document.
const editTools=['select','box','move','rotate','scale','pan'];
const objectLabels={stage:'Сцена',entrance:'Вход',building:'Павильон',autocamp:'Автокемпинг',
 camping:'Палатка',comfort:'Палатка «Комфорт»',parking:'Автомобиль',tree:'Дерево',
 foodcourt:'Фудкорт',toilet:'Туалет',water:'Вода',shower:'Душ',medical:'Медпункт',
 security:'Охрана',info:'Информация',custom:'Объект',fence:'Ограждение'};
function enableEditor(cmd){
 if(!editor){
  cancelTap();
  indexModels();
  pins.hidden=true;
  editor={ids:new Set(),tool:'select',drag:null,space:false,handles:[],bounds:new T.Box3()};
  const items=[],counts=new Map();
  const pitches=site.places.filter(t=>t.number);
  for(const {id,name,category,x,z} of [...objectIndex.values()].sort((a,b)=>a.id-b.id)){
   const label=category==='medical'?'Медпункт':category==='shower'?'Душевая':
     name||objectLabels[category]||'Объект';
   let pitch=null;
   if(category==='autocamp'){
    let best=6;
    for(const t of pitches){
     const d=hypot(t.x-x,t.z-z);
     if(d<best){pitch=t.number;best=d;}
    }
   }
   const n=(counts.get(label)||0)+1;
   counts.set(label,n);
   const caption=pitch?label+' · место '+pitch:name&&n===1?label:label+' №'+n;
   items.push({id,name:caption,category,x:+x.toFixed(2),z:+z.toFixed(2)});
  }
  emit('objectCatalog',{items});
 }
 if(editTools.includes(cmd.tool))editor.tool=cmd.tool;
 editor.snap=!!cmd.snap;
 editorCursor();
}
function editorCursor(){
 if(!editor)return;
 field.style.cursor=editor.space||editor.tool==='pan'?'grab':
   ({box:'crosshair',move:'move',scale:'nwse-resize',rotate:'crosshair'})[editor.tool]||'default';
}
function editorPick(x,y){
 pickRay.setFromCamera(pickNdc.set(x/w*2-1,1-y/h*2),active);
 const hits=[];
 for(const m of model.children){
  if(!m.visible||!m.userData.objects)continue;
  m.raycast(pickRay,hits);
 }
 hits.sort((a,b)=>a.distance-b.distance);
 for(const {object,instanceId} of hits){
  const id=object.userData.objects[instanceId];
  if(id&&!objectPose(id).hidden)return id;
 }
}
function editorSelect(ids,focus=false){
 editor.ids=new Set(ids.filter(id=>objectIndex.has(id)));
 refreshEditSelection();
 emit('objectSelection',{ids:[...editor.ids]});
 if(focus)focusEditSelection();
 requestDraw();
}
// A single instanced accent per shape even if an entire campsite is selected.
function refreshEditSelection(){
 const groups=new Map();
 for(const mesh of selection.children)mesh.dispose();
 selection.clear();
 for(const id of editor.ids){
  if(objectPose(id).hidden)continue;
  const entry=objectIndex.get(id);
  for(const part of entry.parts){
   if(part.mesh.parent!==model)continue;
   const g=part.mesh.geometry;
   if(!groups.has(g))groups.set(g,[]);
   groups.get(g).push(part);
  }
 }
 for(const [g,parts] of groups){
  const m=new T.InstancedMesh(g,accent,parts.length);
  m.userData.sources=parts;
  selection.add(m);
 }
 updateEditOutline();
}
function updateEditOutline(){
 const bounds=editor.bounds.makeEmpty();
 const box=new T.Box3();
 for(const m of selection.children){
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  m.userData.sources.forEach(({mesh,i},j)=>{
   mesh.getMatrixAt(i,partMatrix);m.setMatrixAt(j,partMatrix);
   bounds.union(box.copy(m.geometry.boundingBox).applyMatrix4(partMatrix));
  });
  m.instanceMatrix.needsUpdate=true;
  m.boundingSphere=null;
 }
 // Hidden objects can still be located and restored through the inspector.
 for(const id of editor.ids){
  const p=objectPose(id);
  if(!p.hidden)continue;
  const e=objectIndex.get(id);
  bounds.expandByPoint(vector.set(e.x+p.dx,height(e.x+p.dx,e.z+p.dz)+p.lift,e.z+p.dz));
 }
}
function focusEditSelection(){
 const bounds=editor.bounds;
 if(bounds.isEmpty())return;
 const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 cameraIntent=null;
 const radius=Math.max(10,Math.hypot(size.x,size.z)*.76,size.y*1.2);
 const d=2*radius*h/Math.max(100,Math.min(w,h)-110)/(plane?1:fov);
 aim({...target,x:center.x,z:center.z,d,b:1.05,ox:0,oy:0},true);
}
function editControls(){
 const bounds=editor.bounds;
 editor.handles=[];
 if(bounds.isEmpty())return;
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
  vector.set(x,y,z).project(active);
  if(Math.abs(vector.z)>1)continue;
  const u=(vector.x+1)*w/2,v=(1-vector.y)*h/2;
  left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);
 }
 if(left>w||right<0||top>h||bottom<0)return;
 const cx=(left+right)/2,cy=(top+bottom)/2;
 const halfW=Math.max(20,(right-left)/2+6),halfH=Math.max(20,(bottom-top)/2+6);
 left=cx-halfW;right=cx+halfW;top=cy-halfH;bottom=cy+halfH;
 ctx.lineWidth=1.5;ctx.strokeStyle='#ffdc32';ctx.shadowBlur=3;ctx.shadowColor='#23101b';
 ctx.strokeRect(left,top,right-left,bottom-top);
 const ry=top<36?bottom+25:top-25;
 ctx.beginPath();ctx.moveTo(cx,top<36?bottom:top);ctx.lineTo(cx,ry);ctx.stroke();
 for(const [x,y,tool] of [[cx,ry,'rotate'],[left,top,'scale'],[right,top,'scale'],[left,bottom,'scale'],[right,bottom,'scale']]){
  editor.handles.push({x,y,tool});
  ctx.fillStyle='#ffda00';ctx.strokeStyle='#30243a';
  if(tool==='rotate'){
   ctx.beginPath();ctx.arc(x,y,10,0,PI*2);ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,5,.4,5.22);ctx.stroke();
   ctx.beginPath();ctx.moveTo(x+2,y-8);ctx.lineTo(x+4,y-3);ctx.lineTo(x-1,y-3);ctx.stroke();
  }else{ctx.fillRect(x-4,y-4,8,8);ctx.strokeRect(x-4,y-4,8,8);}
 }
 editor.screenCenter={x:cx,y:cy};
}
function editorOverlay(){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();
 editControls();
 const g=editor.drag;
 if(g?.moved){
  if(g.tool==='box'){
   ctx.shadowBlur=0;ctx.fillStyle='#ffe34a26';ctx.strokeStyle='#ffdc32';ctx.lineWidth=1.5;
   ctx.setLineDash([5,3]);ctx.fillRect(g.x,g.y,g.u-g.x,g.v-g.y);ctx.strokeRect(g.x,g.y,g.u-g.x,g.v-g.y);
  }else if(g.hint){
   ctx.font='700 12px Festival, sans-serif';
   const width=ctx.measureText(g.hint).width+18,x=clamp(g.u+15,2,w-width-2),y=clamp(g.v+15,2,h-28);
   ctx.fillStyle='#211b2aea';ctx.fillRect(x,y,width,26);
   ctx.fillStyle='#fff';ctx.fillText(g.hint,x+9,y+17);
  }
 }
 ctx.restore();
}
function editHandleAt(x,y){
 return editor.handles.find(p=>hypot(p.x-x,p.y-y)<11);
}
function marqueeObjects(g){
 const left=Math.min(g.x,g.u),right=Math.max(g.x,g.u),top=Math.min(g.y,g.v),bottom=Math.max(g.y,g.v);
 const ids=g.add?new Set(editor.ids):new Set();
 for(const {id,x,z} of objectIndex.values()){
  const p=objectPose(id);
  if(p.hidden)continue;
  const [u,v,k]=project(x+p.dx,z+p.dz,p.lift);
  if(Math.abs(k)<=1&&u>=left&&u<=right&&v>=top&&v<=bottom)ids.add(id);
 }
 editorSelect([...ids]);
}

// One gesture produces one change in the CMS history. Preview transforms
// are reversible, so Escape or loss of pointer capture never commits a drag.
const editRound=n=>Math.round(n*1000)/1000;
function normalizeEdit(p){
 const angle=editRound(p.angle%360);
 return {dx:editRound(clamp(p.dx,-3000,3000)),dz:editRound(clamp(p.dz,-3000,3000)),
  angle,scale:editRound(clamp(p.scale,.1,8)),lift:editRound(clamp(p.lift,-10,100)),...(p.hidden?{hidden:true}:{})};
}
function editGroup(){
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,minScale=8,maxScale=.1;
 for(const id of editor.ids){
  const entry=objectIndex.get(id),p=objectPose(id);
  const x=entry.x+p.dx,z=entry.z+p.dz;
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  minScale=Math.min(minScale,p.scale);maxScale=Math.max(maxScale,p.scale);
 }
 return {x:(minX+maxX)/2,z:(minZ+maxZ)/2,min:.1/minScale,max:8/maxScale};
}
function groupEdit(group,angle=0,factor=1,dx=0,dz=0){
 const a=angle*PI/180;
 factor=clamp(factor,group.min,group.max);
 const c=cos(a)*factor,s=sin(a)*factor;
 return (p,e)=>{
  const x=e.x+p.dx-group.x,z=e.z+p.dz-group.z;
  return {...p,dx:p.dx+dx+x*(c-1)-z*s,dz:p.dz+dz+x*s+z*(c-1),angle:p.angle+angle,scale:p.scale*factor};
 };
}
function changeSelected(update,preview=false){
 const next=preview?null:{...objectChanges};
 let dirty=false;
 for(const id of editor.ids){
  const entry=objectIndex.get(id),old=objectPose(id),p=normalizeEdit(update(old,entry));
  if(!validPose(p))continue;
  if(!samePose(p,old))dirty=true;
  positionModel(entry,p);
  if(!preview){
   if(samePose(p,originalPose))delete next[id];else next[id]=p;
  }
 }
 if(!preview&&dirty){
  objectChanges=next;
  for(const id of editor.ids)dirtyShadow(id);
  emit('objectChanges',{data:next});
 }
 if(preview)updateEditOutline();else refreshEditSelection();
 requestDraw();
}
function editAction(cmd){
 if(!editor.ids.size)return;
 const {action,field:key,value}=cmd;
 if(action==='focus'){focusEditSelection();return;}
 if(action==='reset')changeSelected(()=>originalPose);
 else if(action==='hide'||action==='show')changeSelected(p=>({...p,hidden:action==='hide'}));
 else if(action==='rotate'&&Number.isFinite(value))changeSelected(groupEdit(editGroup(),value));
 else if(action==='set'&&Object.prototype.hasOwnProperty.call(originalPose,key)&&Number.isFinite(value))changeSelected(p=>({...p,[key]:value}));
}
function editStart(e){
 if(editor.drag)return true;
 const x=e.clientX,y=e.clientY,add=e.ctrlKey||e.metaKey;
 if(e.button!==0||editor.space||editor.tool==='pan')return false;
 const handle=!add&&editor.tool==='select'&&editHandleAt(x,y);
 // Explicit transform tools operate on the current selection across the
 // entire canvas. A neighbouring prop under the drag must not steal focus.
 const lock=editor.ids.size&&!add&&editor.tool!=='select';
 const id=handle||lock||editor.tool==='box'?null:editorPick(x,y);
 let tool=handle?.tool||editor.tool;
 if(add&&id){
  const ids=new Set(editor.ids);
  if(ids.has(id))ids.delete(id);else ids.add(id);
  editorSelect([...ids]);return true;
 }
 const already=id&&editor.ids.has(id);
 if(id&&!already)editorSelect([id]);
 if(tool==='select')tool=id?'move':'box';
 if(add||!editor.ids.size)tool='box';
 const center=editor.screenCenter||{x,y};
 editor.drag={pointer:e.pointerId,x,y,u:x,v:y,tool,add,id,already,handle,center,
   group:editGroup(),ground:unproject(x,y),moved:false};
 field.setPointerCapture(e.pointerId);
 return true;
}
function editMotion(e){
 const g=editor.drag;
 if(!g){
  if(!fingers.size&&!editor.space){
   const handle=editor.tool==='select'&&editHandleAt(e.clientX,e.clientY);
   if(handle)field.style.cursor=handle.tool==='rotate'?'grab':'nwse-resize';else editorCursor();
  }
  return false;
 }
 if(g.pointer!==e.pointerId)return true;
 const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(!g.moved&&hypot(dx,dy)<3)return true;
 g.moved=true;g.u=e.clientX;g.v=e.clientY;
 const snap=(num,step)=>(editor.snap||e.shiftKey)?Math.round(num/step)*step:num;
 if(g.tool==='box'){
  field.style.cursor='crosshair';requestDraw();return true;
 }
 if(g.tool==='move'){
  const point=unproject(g.u,g.v);
  if(!point||!g.ground)return true;
  const mx=snap(point[0]-g.ground[0],1),mz=snap(point[1]-g.ground[1],1);
  g.update=groupEdit(g.group,0,1,mx,mz);
  g.hint='X '+mx.toFixed(1)+'   Z '+mz.toFixed(1);
  field.style.cursor='move';
 }else if(g.tool==='rotate'){
  const {x,y}=g.center;
  const radians=g.handle?wrap(atan(g.v-y,g.u-x)-atan(g.y-y,g.x-x)):dx*PI/180;
  const angle=snap(radians*180/PI,15);
  g.update=groupEdit(g.group,angle);
  g.hint=angle.toFixed(1)+'°';field.style.cursor='grabbing';
 }else if(g.tool==='scale'){
  const {x,y}=g.center;
  const ratio=g.handle?hypot(g.u-x,g.v-y)/Math.max(1,hypot(g.x-x,g.y-y)):2**((dx-dy)/120);
  const factor=clamp(snap(ratio,.1),g.group.min,g.group.max);
  g.update=groupEdit(g.group,0,factor);
  g.hint=Math.round(factor*100)+'%';field.style.cursor='nwse-resize';
 }
 if(g.update){
  if(!g.clearShadow){g.clearShadow=true;for(const id of editor.ids)dirtyShadow(id);}
  g.pending=true;requestDraw();
 }
 return true;
}
function editFinish(e){
 const g=editor.drag;
 if(!g||g.pointer!==e.pointerId)return false;
 if(e.type!=='pointerup'){cancelEdit();return true;}
 if(g.moved||hypot(e.clientX-g.x,e.clientY-g.y)>=3)editMotion(e);
 editor.drag=null;
 if(g.clearShadow)for(const id of editor.ids)dirtyShadow(id);
 if(g.moved&&g.tool==='box')marqueeObjects(g);
 else if(g.moved&&g.update)changeSelected(g.update);
 else if(!g.moved&&!g.add&&!g.handle){
  if(g.id&&g.already&&editor.ids.size>1)editorSelect([g.id]);
  else if(g.tool==='box'){
   const id=editorPick(g.x,g.y);editorSelect(id?[id]:[]);
  }
 }
 editorCursor();requestDraw();
 return true;
}
function cancelEdit(){
 if(!editor)return;
 const g=editor.drag;
 editor.drag=null;editor.space=false;
 if(g&&field.hasPointerCapture(g.pointer))field.releasePointerCapture(g.pointer);
 if(g?.update){for(const id of editor.ids)dirtyShadow(id);changeSelected(p=>p,true);}
 editorCursor();requestDraw();
}
function editKey(e){
 const key=e.key.toLowerCase(),command=e.ctrlKey||e.metaKey;
 if(command&&(e.code==='KeyZ'||e.code==='KeyY'||['z','y'].includes(key))){
  cancelEdit();emit('history',{redo:!!(e.shiftKey||e.code==='KeyY'||key==='y')});return true;
 }
 if(command||e.altKey)return false;
 if(key==='escape'){
  if(editor.drag)cancelEdit();else editorSelect([]);
  return true;
 }
 if(editor.drag)return true;
 if(key===' '){editor.space=true;editorCursor();return true;}
 const tool={KeyV:'select',KeyB:'box',KeyG:'move',KeyR:'rotate',KeyS:'scale',KeyH:'pan'}[e.code];
 if(tool){editor.tool=tool;editorCursor();emit('editorTool',{tool});return true;}
 if(!editor.ids.size)return false;
 if(e.code==='KeyF'){focusEditSelection();return true;}
 if(key==='delete'||key==='backspace'){editAction({action:'hide'});return true;}
 const dir={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[key];
 if(!dir)return false;
 const step=e.shiftKey?5:editor.snap?1:.25;
 const x=(dir[0]*cos(pose.a)+dir[1]*sin(pose.a))*step;
 const z=(dir[1]*cos(pose.a)-dir[0]*sin(pose.a))*step;
 changeSelected(groupEdit(editGroup(),0,1,x,z));
 return true;
}
function editingCommand(cmd){
 if(cmd.type==='editor'){
  cancelEdit();enableEditor(cmd);return true;
 }
 if(!editor)return false;
 if(cmd.type==='selectObjects'&&Array.isArray(cmd.ids)){
  cancelEdit();editorSelect(cmd.ids,cmd.focus);return true;
 }
 if(cmd.type==='editObjects'){cancelEdit();editAction(cmd);return true;}
 return false;
}
