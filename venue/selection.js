// Instance IDs join the separate roof, walls and signs of one object. For
// picking we only raycast on a tap, never while the camera is moving.
const pickRay=new T.Raycaster(), pickNdc=new T.Vector2();
const selection=new T.Group();
selection.name='Выбранный объект';
const accent=new T.MeshLambertMaterial({side:T.DoubleSide,color:0x82711a,emissive:0xffa200,
  fog:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
let pendingPick=null,focusedObject=null;
function objectCategory(t){
  if(t.number)return 'autocamp';
  if(t.stage)return 'stage';
  if(t.id==='plan-2026-main-gate-booth'||t.id==='plan-2026-main-gate')return 'entrance';
  if(t.category==='service')return ['medical','security'].includes(t.icon)?t.icon:'info';
  if(t.category==='trade')return 'foodcourt';
  if(t.category==='car'||t.category==='exit'||t.icon==='gate')return 'entrance';
  return t.category;
}
function containsPoint(t,x,z){
  return hypot(t.x-x,t.z-z)<=t.radius&&t.parts.some(([outer,...holes])=>
    inside([x,z],outer)&&!holes.some(r=>inside([x,z],r)));
}
function placeForObject(category,x,z){
  let closest=null,dist=Infinity;
  // Long WC rows and merchandise stands extend beyond their published pin.
  const reach=category==='toilet'?36:category==='building'?26:category==='security'?34:16;
  for(const t of site.places){
    if(objectCategory(t)!==category)continue;
    if(containsPoint(t,x,z))return t;
    const d=hypot(t.x-x,t.z-z);
    if(d<dist&&d<Math.max(reach,t.radius+8)){closest=t;dist=d;}
  }
  return closest;
}
function pickObject(x,y){
  pickRay.setFromCamera(pickNdc.set(x/w*2-1,1-y/h*2),active);
  const hits=[];
  for(const mesh of model.children){
    if(!mesh.visible||!mesh.userData.objects||!mesh.userData.filter)continue;
    if(site.filter!=='all'&&mesh.material!==highlight&&!focusedObject)continue;
    mesh.raycast(pickRay,hits);
  }
  hits.sort((a,b)=>a.distance-b.distance);
  for(const {object:mesh,instanceId:i,point} of hits){
    const id=mesh.userData.objects[i];
    if(!id||objectPose(id).hidden)continue;
    const category=mesh.userData.filter;
    const original=objectChanges[id]&&objectIndex.get(id);
    const place=(original&&placeForObject(category,original.x,original.z))||placeForObject(category,point.x,point.z);
    if(place)return {id,place,x:point.x,z:point.z,direct:true};
  }
  return null;
}
// A search result or accessible button has a place ID, but no screen ray.
// Resolve one matching model near the pin, leaving empty ground unpainted.
function closestObject(place){
  const category=objectCategory(place);
  let match=null,dist=place.number?4:place.area?22:Math.max(category==='building'?26:8,place.radius+3);
  for(const mesh of model.children){
    const ids=mesh.userData.objects;
    if(!ids||mesh.userData.filter!==category)continue;
    const a=mesh.instanceMatrix.array;
    for(let i=0;i<ids.length;i++){
      if(!ids[i]||objectPose(ids[i]).hidden)continue;
      const base=objectChanges[ids[i]]&&objectIndex.get(ids[i]);
      const x=a[i*16+12],z=a[i*16+14],d=hypot(place.x-(base?.x??x),place.z-(base?.z??z));
      if(d>=dist)continue;
      dist=d;match={id:ids[i],place,x,z};
    }
  }
  return match;
}
function updateSelection(){
  if(editor)return;
  const place=state.picking||state.routes?.length?null:selectedPlace();
  const hit=place&&pendingPick?.place.key===place.key?pendingPick:null;
  if(hit||place!==focusedObject?.place){
    pendingPick=null;
    focusedObject=place?(hit||closestObject(place)):null;
  }
  paintSelection(lastTap?.preview||focusedObject);
}
function paintSelection(object){
  if(selection.children[0]?.userData.selectedId===object?.id)return;
  for(const mesh of selection.children)mesh.dispose();
  selection.clear();
  if(!object)return;
  // Share geometry and copy only the selected transforms. This preserves all
  // other instance colours and uses the depth buffer for roofs and walls.
  const matrix=new T.Matrix4();
  for(const source of model.children){
    const ids=source.userData.objects;
    if(!ids)continue;
    const indices=[];
    for(let i=0;i<ids.length;i++)if(ids[i]===object.id)indices.push(i);
    if(!indices.length)continue;
    const mesh=new T.InstancedMesh(source.geometry,accent,indices.length);
    indices.forEach((j,i)=>{source.getMatrixAt(j,matrix);mesh.setMatrixAt(i,matrix);});
    mesh.userData.selectedId=object.id;
    selection.add(mesh);
  }
}
function choosePlace(place,hit=null){
  pendingPick=hit;
  if(selectedPlace()?.key===place.key){
    updateSelection();
    if(hit){cameraIntent={type:'focus',x:hit.x,z:hit.z,zoom:18};refocus();}
    requestDraw();
  }
  emit('place',{kind:place.kind,id:place.id,...(hit?{x:hit.x,z:hit.z}:{})});
}
