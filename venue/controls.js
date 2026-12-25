const fingers=new Map();
let gesture,dragged=false,lastTap,wheelTimer;
function gestureMoving(){
  return !!editor?.drag?.moved||(dragged&&fingers.size>0)||!!wheelTimer;
}
function cancelTap(){
  if(!lastTap)return;
  clearTimeout(lastTap.timer);
  lastTap=null;
  paintSelection(focusedObject);
  requestDraw();
}
function resetGestures(){
  if(editor)cancelEdit();
  cancelTap();
  fingers.clear();dragged=false;
  clearTimeout(wheelTimer);wheelTimer=null;
}
function zoom(factor,cx=w/2+pose.ox,cy=h/2+pose.oy){
  cameraIntent=null;
  const d=clamp(target.d*factor,14,Math.max(1700,1150*h/w)),ratio=(target.d-d)/h*(plane?1:fov);
  const dx=(cx-w/2-target.ox)*ratio,dz=(cy-h/2-target.oy)*ratio/(plane?1:Math.max(.45,sin(target.b)));
  aim({...target,d,x:target.x+dx*cos(target.a)+dz*sin(target.a),z:target.z-dx*sin(target.a)+dz*cos(target.a)});
}
function drag(dx,dy,p){
  const step=p.d*(plane?1:fov)/h;
  const r=dx*step,s=dy*step/(plane?1:Math.max(.46,sin(p.b)));
  return {...p,x:p.x-r*cos(p.a)-s*sin(p.a),z:p.z+r*sin(p.a)-s*cos(p.a)};
}
function reading(){
  const [a,b]=fingers.values();
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:hypot(a.x-b.x,a.y-b.y),r:Math.atan2(b.y-a.y,b.x-a.x)}:a;
}
function begin(){gesture={...reading(),pose:{...pose}};}
north.onclick=()=>{cancelTap();cameraIntent=null;aim({...target,a:0});};
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('wheel',e=>{
  if(!ready)return;
  e.preventDefault();if(editor?.drag)return;cancelTap();emit('interact');
  zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.0017,-.46,.46)),e.clientX,e.clientY);
  // With reduced motion there is no animated tail to restore full resolution.
  if(!animating){
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(()=>{wheelTimer=null;requestDraw();},110);
  }
},{passive:false});
document.addEventListener('pointerdown',e=>{
  if(!ready||fingers.size>=2||north.contains(e.target))return;
  if(editor){
    e.preventDefault();field.focus?.({preventScroll:true});
    if(editStart(e))return;
    field.setPointerCapture(e.pointerId);
  }
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,rotate:editor?e.button===2:e.button!==0||e.shiftKey});
  if(fingers.size===2){cancelTap();emit('interact');}
  else if(e.target.closest('button'))cancelTap();
  dragged=fingers.size>1;begin();
});
document.addEventListener('pointermove',e=>{
  if(editor&&editMotion(e))return;
  const f=fingers.get(e.pointerId);if(!f)return;
  f.x=e.clientX;f.y=e.clientY;
  const now=reading(),dx=now.x-gesture.x,dy=now.y-gesture.y;
  if(!dragged && hypot(dx,dy)<4)return;
  if(!dragged){cancelTap();emit('interact');}
  if(!field.hasPointerCapture(e.pointerId))field.setPointerCapture(e.pointerId);
  dragged=true;cameraIntent=null;
  const base=gesture.pose;
  let next;
  if(fingers.size===2){
    next={...base,d:base.d*Math.max(5,gesture.d)/Math.max(5,now.d),
      a:base.a+wrap(now.r-gesture.r),b:base.b-dy*.005};
    next=drag(dx,plane?dy:0,next);
  }else if(f.rotate)next={...base,a:base.a+dx*.006,b:base.b-dy*.005};
  else next=drag(dx,dy,base);
  aim(next,true);
});
function release(e){
  if(editor&&editFinish(e))return;
  if(!fingers.delete(e.pointerId))return;
  if(fingers.size){begin();return;}
  if(dragged||editor){requestDraw();return;}
  if(e.type!=='pointerup'||e.button!==0||e.target.closest('button'))return;
  const time=performance.now(),x=e.clientX,y=e.clientY;
  if(lastTap&&time-lastTap.time<260&&hypot(lastTap.x-x,lastTap.y-y)<30){
    cancelTap();emit('interact');zoom(.48,x,y);return;
  }
  cancelTap();
  const result=tapTarget(x,y);
  if(state.picking){if(result)tap(result);return;}
  // Pick once at the release position. Only the host action waits for a
  // possible double tap, so moving the camera cannot change the tapped object.
  const preview=result?.hit||(result?.place&&closestObject(result.place));
  if(preview)paintSelection(preview);
  lastTap={time,x,y,preview,point:result?.point,timer:setTimeout(()=>{
    lastTap=null;
    if(result)tap(result);
    if(!preview)requestDraw();
  },260)};
  requestDraw();
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,release);
document.addEventListener('click',e=>{if(dragged&&e.detail>0&&!north.contains(e.target))e.stopPropagation();},true);
window.addEventListener('blur',()=>{if(editor)resetGestures();});
document.addEventListener('keyup',e=>{if(editor&&e.key===' '){editor.space=false;editorCursor();}});
document.addEventListener('keydown',e=>{
  if(editor&&editKey(e)){e.preventDefault();return;}
  if(!ready||e.ctrlKey||e.metaKey||e.altKey)return;
  const dir={ArrowUp:[0,45],ArrowDown:[0,-45],ArrowLeft:[45,0],ArrowRight:[-45,0]}[e.key];
  if(dir||['Home','+','=','-'].includes(e.key))cancelTap();
  if(dir){cameraIntent=null;emit('interact');aim(drag(...dir,target));}
  else if(e.key==='Home'){cameraIntent={type:'home'};refocus();}
  else if(e.key==='+'||e.key==='=')zoom(.72);
  else if(e.key==='-')zoom(1/.72);
  else return;
  e.preventDefault();
});
start().catch(err=>{console.error(err.message);emit('error');});
