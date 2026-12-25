// Coordinate system and camera angles follow the supplied procedural model.
// The host owns the navigation UI, schedule and geographic coordinates.
const T=window.THREE, $=id=>document.getElementById(id);
const field=$('field'), paths=$('paths'), pins=$('labels'), north=$('north');
const scene=new T.Scene(), perspective=new T.PerspectiveCamera(48,1,.15,5900);
const overhead=new T.OrthographicCamera(-1,1,1,-1,.1,4600);
const vector=new T.Vector3(), sun=new T.DirectionalLight(), ambient=new T.HemisphereLight();
const fov=2*Math.tan(24*PI/180), wrap=a=>Math.atan2(sin(a),cos(a));
let w=1,h=1,dpr=1,renderDpr=0,active=perspective,renderer,model,plane=false;
let state={},site={places:[],filter:'all'},cameraIntent={type:'home'};
let pose={},target={},last=0,raf=0,ready=false,reported=false,loadedSite=false,animating=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const scale=()=>pose.d*(plane?1:fov)/h;
function emit(type,fields={}) {
  const packet={type,...fields};
  if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(packet));
  else if(window.parent!==window) window.parent.postMessage(packet,'*');
}
function usable() {
  const top=clamp(state.top??10,0,h*.36);
  const bottom=clamp(state.bottom??cameraIntent?.sheetHeight??10,0,Math.max(0,h-top-112));
  const right=state.sidePanel?w*.48:0;
  return {top,bottom,width:w-right,height:Math.max(94,h-top-bottom),ox:-right/2,oy:(top-bottom)/2};
}
let tabActive=true,lightTimer;
const visibleScene=()=>tabActive&&!document.hidden;
function requestDraw(){
  if(ready&&!raf&&(!reported||visibleScene())) raf=requestAnimationFrame(draw);
}
function aim(next,immediate=false) {
  const maxD=Math.max(1700,1150*h/w);
  target={...next,x:clamp(next.x,50,1020),z:clamp(next.z,-95,1250),d:clamp(next.d,14,maxD),
    b:clamp(next.b,.29,1.55),a:pose.a==null?next.a:pose.a+wrap(next.a-pose.a)};
  animating=!(immediate||state.reduceMotion||reduced.matches||!pose.d);
  if(!animating) pose={...target};
  requestDraw();
}
function refocus(immediate=false) {
  const i=cameraIntent, v=usable(), W=Math.max(120,v.width-62), H=Math.max(90,v.height-64);
  if(!i){aim({...target,oy:v.oy,ox:v.ox},immediate);return;}
  let next={x:555,z:645,a:0,b:1.08,d:800,oy:v.oy,ox:v.ox};
  if(i.type==='home') {
    const tall=w<v.height*1.3;
    if(plane) next.d=h*Math.max(650/W,940/H);
    else {
      // Aim towards the entrance so the western lots and the last parking
      // row both fit. Allow for the foreground expanding in perspective.
      const span=Math.max((tall?790:1150)/W,(tall?1160:1020)/H,(tall?1300:1100)/v.height);
      Object.assign(next,{a:tall?-.62:-1.03,b:tall?.92:.8,x:370,z:680,
        d:h*span,oy:v.oy-(tall?14:0)-Math.max(0,v.height-540)*.08});
    }
  } else if(i.type==='fit') {
    const routeH=state.routes?.length?Math.max(58,v.height-54):H;
    const xs=i.points.map(p=>p[0]),zs=i.points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    Object.assign(next,{x:(x0+x1)/2,z:(z0+z1)/2,b:1.28,
      d:h*Math.max((x1-x0+10)/W,(z1-z0+10)/routeH,.071)*(plane?1:1.31)});
    if(state.routes?.length && v.width>v.height*1.45 && z1-z0>x1-x0){
      // A north-south route has more room across a landscape screen.
      next.a=-PI/2;
      next.d=h*Math.max((z1-z0+10)/W,(x1-x0+10)/routeH,.071)*(plane?1:1.31);
    }else if (site.filter==='autocamp'&&!state.routes?.length) {
      const block=site.blocks?.find(t=>t.id===state.pitchGroup);
      if(block){
        // Align the two rows with the screen, including the diagonal 267–296 block.
        const a=block.angle;
        const sideSpace=w>=540&&h<=490&&!state.picking?66:0;
        const rx=xs.map((x,j)=>x*cos(a)-zs[j]*sin(a));
        const rz=xs.map((x,j)=>x*sin(a)+zs[j]*cos(a));
        const midX=(Math.max(...rx)+Math.min(...rx))/2,midZ=(Math.max(...rz)+Math.min(...rz))/2;
        // Keep the last labels clear of the controls on compact displays.
        Object.assign(next,{a,x:midX*cos(a)+midZ*sin(a),z:midZ*cos(a)-midX*sin(a),ox:-sideSpace/2,
          oy:v.oy-(h<=490&&w>=540?0:Math.min(30,Math.max(0,(224-v.height)/2))),
          d:h*Math.max((Math.max(...rx)-Math.min(...rx))/(w-26-sideSpace),
            (Math.max(...rz)-Math.min(...rz))/H,.074)*(plane?1:1.12)});
      } else if(w>v.height*2){
        // On landscape phones put the long axis of the site along the screen.
        next.a=-PI/2;next.b=1.38;
        next.d=h*Math.max((z1-z0+18)/W,(x1-x0+12)/Math.max(96,v.height-30))*(plane?1:1.18);
      } else {
        next.d=h*Math.max((x1-x0+12)/W,(z1-z0+12)/(H+24))*(plane?1:1.24);
        next.ox=-Math.min(28,w*.07);
      }
    }
  } else {
    const selected=selectedPlace();
    const place=selected && !state.follow && !state.picking && !state.routes?.length &&
      (hypot(selected.x-i.x,selected.z-i.z)<45 || selected.area) ? selected : null;
    const stage=place?.stage;
    const moved=place&&focusedObject?.place===place&&objectChanges[focusedObject.id];
    const anchor=moved&&objectIndex.get(focusedObject.id);
    const mpp=43800/Math.pow(2,clamp(i.zoom||17,13,21));
    next.x=place?.x??i.x;next.z=place?.z??i.z;
    next.d=h*mpp*(plane?1:1/fov);
    if(anchor&&!place.number&&(!place.area||stage||focusedObject.direct)){
      next.x=anchor.x+moved.dx;next.z=anchor.z+moved.dz;
      next.d=Math.max(next.d,h*(stage?94:32)*moved.scale/W);
    }
    if(stage && !plane){
      const angle={'ren-tv':-1.54,south:-1.91,west:.86};
      next.a=angle[stage];next.b=.365;
      next.d=h*Math.max((stage==='ren-tv'?94:77)/W,57/H)*(moved?.scale||1);
      next.oy+=Math.min(v.height*.12,7/next.d*h);
    } else if(place?.number) {
      next.b=1.34;
      if(plane&&place.group)next.a=site.blocks.find(t=>t.caption===place.group)?.angle??0;
      next.d=h*clamp(20/v.height,.066,.078)*(plane?1:1.12);
    } else if(place&&focusedObject?.place===place&&focusedObject.direct){
      next.x=focusedObject.x;next.z=focusedObject.z;
      next.b=.89;
      next.d=h*Math.max(26/W,22/H)*(plane?1:1.1);
    } else if(place?.area){
      const coords=place.parts.flat(2);
      if(coords.length){
        const edge=Math.max(...coords.map(p=>Math.abs(p[0]-place.x)))*2;
        const span=Math.max(...coords.map(p=>Math.abs(p[1]-place.z)))*2;
        next.d=h*Math.max((edge+6)/W,(span+6)/H,.15)*(plane?1:1.15);
      }
    } else if(place && !plane){
      next.b=.73;
      next.d=Math.max(next.d,h*48/W,h*45/H);
    }
  }
  aim(next,immediate);
}
function selectedPlace(){
  return site.places.find(p=>p.id===(p.kind==='zone'?state.zone:state.poi));
}
function resize(){
  w=Math.max(1,innerWidth);h=Math.max(1,innerHeight);
  dpr=Math.max(.65,Math.min(devicePixelRatio||1,2,Math.sqrt(2600000/(w*h))));
  paths.width=Math.round(w*dpr);paths.height=Math.round(h*dpr);
  renderDpr=0;
  refocus(true);
}
function setCamera(){
  const {x,z,a,b,d,ox,oy}=pose;
  active=plane?overhead:perspective;
  active.clearViewOffset();
  if(plane) {
    const m=d*.5;
    Object.assign(active,{left:-m*w/h,right:m*w/h,top:m,bottom:-m});
    active.position.set(x,1620,z);active.up.set(-sin(a),0,-cos(a));active.lookAt(x,0,z);
  } else {
    const y=height(x,z)+Math.min(1.7,d*.014);
    active.aspect=w/h;active.near=clamp(d/470,.15,2);
    active.position.set(x+sin(a)*cos(b)*d,y+sin(b)*d,z+cos(a)*cos(b)*d);active.lookAt(x,y,z);
  }
  active.setViewOffset(w,h,-ox,-oy,w,h);
  active.updateProjectionMatrix();active.updateMatrixWorld();
  scene.fog.density=plane?0:Math.min(.0005,.25/d);
}
function project(x,z,rise=0){
  vector.set(x,height(x,z)+rise,z).project(active);
  return [(vector.x+1)*w/2,(1-vector.y)*h/2,vector.z];
}
// Intersect the view ray with the same height field used to build the mesh.
// No approximate flat-plane taps on slopes, even with a rotated camera.
function unproject(x,y){
  const ndcX=x/w*2-1,ndcY=1-y/h*2;
  const origin=new T.Vector3(ndcX,ndcY,-1).unproject(active);
  const dir=new T.Vector3(ndcX,ndcY,1).unproject(active).sub(origin).normalize();
  if(dir.y>-.02)return null;
  let terrain=height(pose.x,pose.z),u,v;
  for(let j=0;j<10;j++){
    const t=(terrain-origin.y)/dir.y;
    u=origin.x+t*dir.x;v=origin.z+t*dir.z;
    const next=height(u,v);
    if(Math.abs(terrain-next)<.003)break;
    terrain=next;
  }
  return [u,v];
}
// The dim and highlighted materials are shared by entire batches. Never alter
// per-instance colours, recreate geometry or fetch another map when filtering.
const originalMaterials=new Map(),baseColours=new Map(),modelFilters=new Set();
const highlight=new T.MeshLambertMaterial({side:T.DoubleSide,color:0x676767,emissive:0xffc800,fog:false});
let appliedFilter='all';
function tintMap(filter){
  if(appliedFilter===filter)return;
  appliedFilter=filter;
  const dim=filter!=='all';
  if(!originalMaterials.size)for(const mesh of new Set([...model.userData.overview,...model.userData.close])){
    originalMaterials.set(mesh,mesh.material);
    if(mesh.userData.filter)modelFilters.add(mesh.userData.filter);
    baseColours.set(mesh.material,mesh.material.color.clone());
  }
  for(const [material,base] of baseColours)material.color.copy(base).multiplyScalar(dim?.22:1);
  const kind=({stage_area:'stage',trade:'foodcourt'})[filter]||filter;
  for(const [mesh,material] of originalMaterials){
    const category=mesh.userData.filter;
    const match=category===kind || (kind==='service'&&['medical','security','info'].includes(category));
    mesh.material=dim&&match?highlight:material;
  }
}
function failScene(){
  ready=false;
  clearInterval(lightTimer);
  cancelAnimationFrame(raf);raf=0;
  renderer?.dispose();
  emit('error');
}
function draw(time){
  raf=0;
  if(!ready||!loadedSite||(reported&&!visibleScene()))return;
  if(editor?.drag?.pending){editor.drag.pending=false;changeSelected(editor.drag.update,true);}
  if(animating){
    const mix=1-Math.exp(-Math.min(85,time-last||16)/85);
    let error=0;
    for(const k in target) {
      const delta=target[k]-pose[k];pose[k]+=delta*mix;
      error+=Math.abs(delta)*(k==='a'||k==='b'?220:1);
    }
    if(error<.12) {pose={...target};animating=false;}
    else requestDraw();
  }
  last=time;
  setCamera();
  try {
    tintMap(state.routes?.length||selectedPlace()?'all':site.filter);
    updateDetail(model,scale());
    if(model.userData.shadows.dirty)drawShadows();
    // Resize only the WebGL buffer, and only immediately before repainting it.
    // Routes and markers retain their own full resolution during motion.
    const ratio=Math.min(dpr,animating||gestureMoving()?1.1:1.6);
    if(renderDpr!==ratio){
      renderer.setDrawingBufferSize(w,h,ratio);
      renderDpr=ratio;
    }
    renderer.render(scene,active);
  } catch {
    failScene();return;
  }
  north.hidden=Math.abs(wrap(pose.a))<.04 || vSmall();
  north.style.top=(state.picking||state.sidePanel?usable().top+8:14)+'px';
  north.firstElementChild.style.transform='rotate('+(pose.a*180/PI)+'deg)';
  if(editor)editorOverlay();else overlay();
  if(loadedSite&&!reported){reported=true;emit('drawn');}
}
function vSmall(){return usable().height<265 || !!state.routes?.length;}
// Render the first frame even when the host has just switched tabs, so
// the WebView handshake can complete. Subsequent work waits for visibility.
function syncActivity(){
  clearInterval(lightTimer);
  if(!visibleScene()){
    if(!scene.fog)lighting();
    resetGestures();
    if(reported){cancelAnimationFrame(raf);raf=0;}
    return;
  }
  lighting();
  lightTimer=setInterval(lighting,300000);
}
function lighting(){
  const hour=(new Date().getUTCHours()+4)%24, night=hour>=22||hour<5;
  scene.background=new T.Color(night?0x303c63:0xd1e4ed);
  scene.fog=new T.FogExp2(night?0x334261:0xd6e7eb,.0004);
  sun.color.set(night?0xdaddff:0xffefdc);sun.intensity=night?.83:2.17;
  ambient.color.set(night?0xc7d8ff:0xf8fbff);
  ambient.groundColor.set(night?0x8a91b5:0xa3a6ae);ambient.intensity=night?1.01:1.62;
  for(const lamp of scene.children)if(lamp.isPointLight)lamp.visible=night;
  requestDraw();
}
async function loadImage(url){
  const img=new Image();img.src=url;await img.decode();return img;
}
async function start(){
  sun.position.set(-315,500,219);scene.add(sun,ambient);
  for(const s of stages) {
    const lamp=new T.PointLight(s.color,580,45);
    lamp.userData.stageName=s.name;
    lamp.position.set(s.x+sin(s.a)*5,height(s.x,s.z)+8,s.z+cos(s.a)*5);
    scene.add(lamp);
  }
  try{
    // Decode the atlas while the graphics context is being created.
    const decoding=loadImage(atlasUrl).catch(()=>null);
    // With on-demand drawing WebKit can present the previous buffer until
    // another gesture. Keep its last frame without running an idle render loop.
    const ua=window.navigator?.userAgent||'';
    const webkit=ua.includes('AppleWebKit/')&&!/Chrom(e|ium)\//.test(ua);
    renderer=new T.WebGLRenderer({canvas:field,antialias:devicePixelRatio<2,alpha:false,
      preserveDrawingBuffer:webkit,powerPreference:'low-power'});
    const ground=await decoding;
    if(!ground)throw Error('Ground texture unavailable');
    model=buildMap(T,(width,height)=>Object.assign(document.createElement('canvas'),{width,height}),false,ground,bakedLayout).scene;
    cropModel(model);scene.add(model,selection);
    field.addEventListener('webglcontextlost',e=>{e.preventDefault();if(ready)failScene();});
  }catch(e){console.warn('3D-карта:',e.message);failScene();return;}
  ready=true;syncActivity();resize();emit('ready');
  document.fonts.ready.then(requestDraw);
}
function handleCommand(cmd) {
  if(editingCommand(cmd)){requestDraw();return;}
  if(cmd.type==='objects'){receiveObjects(cmd.data);return;}
  if(editor?.drag&&['state','home','fit','focus','zoom'].includes(cmd.type))cancelEdit();
  if(lastTap && (cmd.type==='site'||cmd.type==='focus'||cmd.type==='fit'||cmd.type==='home'||cmd.type==='zoom'||
    cmd.type==='state'&&['picking','mode','zone','poi','pitchGroup'].some(key=>cmd.data[key]!==state[key])))cancelTap();
  switch(cmd.type){
    case 'activity':tabActive=cmd.active;syncActivity();return;
    case 'clearImages': pictures.clear();break;
    case 'image': receivePicture(cmd);break;
    case 'site':
      site=cmd.data;loadedSite=true;indexPlaces();updateSelection();
      if (cameraIntent?.type==='focus'||(cameraIntent?.type==='fit'&&site.filter==='autocamp')) refocus();
      break;
    case 'state': {
      const old=state,wasPlane=plane;
      state=cmd.data;plane=state.mode==='2d';updateSelection();
      if(state.follow&&state.user&&(!old.follow||!old.user||hypot(old.user[0]-state.user[0],old.user[1]-state.user[1])>.2)){
        cameraIntent={type:'focus',x:state.user[0],z:state.user[1],zoom:17};
        refocus();
      }else if(wasPlane!==plane||old.top!==state.top||old.bottom!==state.bottom||old.sidePanel!==state.sidePanel||
          state.zone!==old.zone||state.poi!==old.poi||state.pitchGroup!==old.pitchGroup)  {
        if(!cameraIntent&&plane!==wasPlane)target={...target,a:0,b:1.04};
        refocus(plane!==wasPlane||!reported);
      }
      break;
    }
    case 'home':case 'focus':case 'fit':
      if(cmd.type==='fit'&&!cmd.points?.length)break;
      cameraIntent=cmd;refocus();break;
    case 'zoom':zoom(2**(-cmd.delta));break;
  }
  requestDraw();
}
function listen(e){
  if(!window.ReactNativeWebView && (window.parent===window || e.source!==window.parent))return;
  let cmd=e.data;
  if(typeof cmd==='string'){try{cmd=JSON.parse(cmd);}catch{return;}}
  if(cmd && ready) handleCommand(cmd);
}
window.addEventListener('message',listen);
if(window.ReactNativeWebView)document.addEventListener('message',listen);
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(ready)syncActivity();});
