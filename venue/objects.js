// Sparse visual changes from the CMS. The original site, entrances and paths
// stay in geographic coordinates. Each model keeps its own local ground pivot.
const originalPose=Object.freeze({dx:0,dz:0,angle:0,scale:1,lift:0});
const objectIndex=new Map();
let objectChanges={},editor=null;
const objectPose=id=>objectChanges[id]||originalPose;
const transform=new T.Matrix4(),partMatrix=new T.Matrix4(),groundPivot=new T.Matrix4();

// Index only affected IDs on a visitor's device. The editor needs the whole
// index for marquee selection. The two detail levels share typed arrays but
// have separate GPU buffers and culling spheres.
function indexModels(wanted){
 const {anchors,overview,close}=model.userData;
 const fresh=new Map();
 for(const mesh of new Set([...overview,...close])){
  const ids=mesh.userData.objects;
  if(!ids)continue;
  const m=mesh.instanceMatrix.array;
  for(let i=0;i<ids.length;i++){
   const id=ids[i];
   if(!id||objectIndex.has(id)||(wanted&&!wanted.has(id)))continue;
   let entry=fresh.get(id);
   if(!entry){
    const origin=anchors.get(id);
    const x=origin?.x??m[i*16+12],z=origin?.z??m[i*16+14];
    const category=origin?.kind||(id>50000?'fence':id>30000?'tree':mesh.userData.filter||'custom');
    entry={id,x,z,y:height(x,z),category,name:origin?.name,parts:[]};
    fresh.set(id,entry);
   }
   entry.parts.push({mesh,i});
  }
 }
 for(const [id,entry] of fresh)objectIndex.set(id,entry);
}
function validPose(p){
 return p&&[p.dx,p.dz,p.angle,p.scale,p.lift].every(Number.isFinite)&&
   Math.abs(p.dx)<=3000&&Math.abs(p.dz)<=3000&&Math.abs(p.angle)<=360&&
   p.scale>=.1&&p.scale<=8&&p.lift>=-10&&p.lift<=100&&
   (p.hidden===undefined||typeof p.hidden==='boolean');
}
function samePose(a,b){
 return a.dx===b.dx&&a.dz===b.dz&&a.angle===b.angle&&a.scale===b.scale&&a.lift===b.lift&&!!a.hidden===!!b.hidden;
}
function positionModel(entry,p){
 const {x,y,z,parts}=entry;
 const u=x+p.dx,v=z+p.dz,ground=height(u,v);
 // Positive rotation is clockwise in the top view. Always compose from the
 // original matrices, never a rounded result of an earlier drag or undo.
 transform.makeRotationY(-p.angle*PI/180).multiplyScalar(p.scale);
 transform.elements[15]=1;
 transform.setPosition(u,ground+p.lift,v).multiply(groundPivot.makeTranslation(-x,-y,-z));
 // Capture both levels BEFORE changing either shared buffer.
 if(!parts[0].base)for(const part of parts){
  part.base=new T.Matrix4();
  part.mesh.getMatrixAt(part.i,part.base);
 }
 for(const {mesh,i,base} of parts){
  if(p.hidden)partMatrix.makeScale(0,0,0).setPosition(x,y,z);
  else if(samePose(p,originalPose))partMatrix.copy(base);
  else partMatrix.multiplyMatrices(transform,base);
  mesh.setMatrixAt(i,partMatrix);
  mesh.instanceMatrix.needsUpdate=true;
  mesh.boundingSphere=null;
  mesh.boundingBox=null;
 }
 if(entry.category==='stage'){
  const lamp=scene.children.find(m=>m.userData.stageName===entry.name);
  if(lamp){
   const s=stages.find(t=>t.name===entry.name);
   lamp.position.set(x+sin(s.a)*5,y+8,z+cos(s.a)*5).applyMatrix4(transform);
   lamp.intensity=p.hidden?0:580;
  }
 }
}
function receiveObjects(data){
 if(!data||typeof data!=='object'||Array.isArray(data))return;
 const next={},missing=new Set();
 for(const [key,p] of Object.entries(data)){
  if(!/^[1-9]\d{0,4}$/.test(key)||!validPose(p))continue;
  next[key]=p;
  if(!objectIndex.has(+key))missing.add(+key);
 }
 if(missing.size)indexModels(missing);
 let changed=false;
 for(const key of new Set([...Object.keys(objectChanges),...Object.keys(next)])){
  const p=next[key]||originalPose,entry=objectIndex.get(+key);
  if(!entry||samePose(objectPose(key),p))continue;
  positionModel(entry,p);
  dirtyShadow(entry.id);
  changed=true;
 }
 objectChanges=next;
 if(!changed)return;
 if(editor)refreshEditSelection();
 else {
  pendingPick=null;focusedObject=null;paintSelection(null);updateSelection();
  if(cameraIntent?.type==='focus'&&selectedPlace())refocus();
 }
 requestDraw();
}

function dirtyShadow(id){
 const layer=model.userData.shadows;
 if(layer.dirty===true)return;
 if(!layer.dirty)layer.dirty=new Set();
 layer.dirty.add(id);
}

function shadowShape(m,skip){
 const id=m[0],p=objectChanges[id];
 if(skip?.has(id)||p?.hidden)return null;
 if(!p)return m;
 const e=objectIndex.get(id),r=p.angle*PI/180;
 const a=(m[1]-e.x)*p.scale,b=(m[2]-e.z)*p.scale;
 return [id,e.x+p.dx+a*cos(r)-b*sin(r),e.z+p.dz+a*sin(r)+b*cos(r),
  m[3]*p.scale,m[4]*p.scale,m[5]-r,Math.max(0,m[6]*p.scale+p.lift),m[7]];
}
function shadowRadius(m){return Math.max(m[3],m[4])*.6+m[6]+2;}

// The clean ground is baked once. Draw contact shadows in texture space
// when a placement changes, never during camera movement or each drag frame.
function drawShadows(){
 const layer=model.userData.shadows;
 const {ground,atlas,marks}=layer;
 const canvas=atlas.image,g=canvas.getContext('2d');
 const skip=editor?.drag?.clearShadow?editor.ids:null;
 // Restrict repaints to the union of old and new footprints, including
 // neighbours. Repeated edits to one tent never repaint the whole forest.
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 function include(m){
  if(!m)return;
  const r=shadowRadius(m);
  x0=Math.min(x0,m[1]-r);x1=Math.max(x1,m[1]+r);
  z0=Math.min(z0,m[2]-r);z1=Math.max(z1,m[2]+r);
 }
 const full=layer.dirty===true;
 if(full)layer.shapes=marks.map(m=>shadowShape(m,skip));
 else {
  for(let i=0;i<marks.length;i++){
   if(!layer.dirty.has(marks[i][0]))continue;
   include(layer.shapes[i]);
   layer.shapes[i]=shadowShape(marks[i],skip);
   include(layer.shapes[i]);
  }
  if(x0===Infinity){layer.dirty=false;return;}
 }
 g.save();
 if(!full){
  const k=canvas.width/1600;
  g.beginPath();
  g.rect(Math.floor((x0+300)*k),Math.floor((z0+175)*k),Math.ceil((x1-x0)*k)+2,Math.ceil((z1-z0)*k)+2);
  g.clip();
 }
 g.drawImage(ground,0,0,canvas.width,canvas.height);
 g.scale(canvas.width/1600,canvas.height/1600);
 g.translate(300,175);
 // Batch neighbouring ellipses with equal opacity into short canvas paths.
 for(let pass=0;pass<2;pass++){
  let opacity=0,batch=0;
  for(let i=0;i<marks.length;i++){
   const m=layer.shapes[i];
   if(!m)continue;
   let x=m[1],z=m[2];
   if(!full){
    const r=shadowRadius(m)+2;
    if(x+r<x0||x-r>x1||z+r<z0||z-r>z1)continue;
   }
   const width=m[3],depth=m[4],angle=-m[5],rise=m[6];
   if(!batch||batch===128||opacity!==m[7]){
    if(batch)g.fill();
    opacity=m[7];batch=0;
    g.fillStyle='rgba(26,32,31,'+(pass?opacity*.85:opacity)+')';
    g.beginPath();
   }
   if(!pass){x+=rise*.35;z-=rise*.26;}
   const rx=pass?width*.55:(width+rise*.9)*.5;
   const rz=pass?depth*.575:(depth+rise*.52)*.5;
   g.moveTo(x+rx*cos(angle),z+rx*sin(angle));
   g.ellipse(x,z,rx,rz,angle,0,PI*2);
   batch++;
  }
  if(batch)g.fill();
 }
 g.restore();atlas.needsUpdate=true;layer.dirty=false;
}
