// Reorder each large batch once. Detailed tiles and overview batches share
// the same CPU buffers, object IDs and colours. Switching zoom never re-bakes
// positions or changes the ID of the object under the pointer.
function splitBatch(source,overview,close){
 const {count,geometry,material}=source, matrices=source.instanceMatrix.array;
 const colors=source.instanceColor.array,ids=source.userData.objects;
 const groups=new Map();
 for(let i=0;i<count;i++){
  const x=Math.floor(matrices[i*16+12]/64),z=Math.floor(matrices[i*16+14]/64);
  const region=count>2300?Math.floor(x/3)+Math.floor(z/3)*64:0;
  if(!groups.has(region))groups.set(region,new Map());
  const cells=groups.get(region),key=x+z*64;
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(i);
 }
 const poses=new Float32Array(count*16),rgb=new Float32Array(count*3),objects=[];
 function batch(from,to){
  const mesh=new T.InstancedMesh(geometry,material,0);
  mesh.count=to-from;
  mesh.name=source.name;
  mesh.instanceMatrix=new T.InstancedBufferAttribute(poses.subarray(from*16,to*16),16);
  mesh.instanceColor=new T.InstancedBufferAttribute(rgb.subarray(from*3,to*3),3);
  mesh.userData={...source.userData,objects:objects.slice(from,to)};
  return mesh;
 }
 for(const cells of groups.values()){
  const first=objects.length;
  for(const cell of cells.values()){
   const start=objects.length;
   for(const i of cell){
    const j=objects.length;
    for(let k=0;k<16;k++)poses[j*16+k]=matrices[i*16+k];
    for(let k=0;k<3;k++)rgb[j*3+k]=colors[i*3+k];
    objects.push(ids[i]);
   }
   close.push(batch(start,objects.length));
  }
  overview.push(cells.size===1?close[close.length-1]:batch(first,objects.length));
 }
 source.dispose();
}

// Keep the original UVs and smooth normals at every tile boundary. The
// overview samples every other vertex. Up close only intersecting tiles draw.
function splitTerrain(turf,overview,close){
 const source=turf.geometry,n=source.parameters.widthSegments,side=n/8;
 const position=source.attributes.position,point=new T.Vector3();
 function tile(x,z,size,step){
  const geo=new T.BufferGeometry(),bounds=new T.Box3();
  for(const [name,attribute] of Object.entries(source.attributes))geo.setAttribute(name,attribute);
  const index=new Uint16Array(6*(size/step)**2);
  let k=0;
  for(let row=z;row<=z+size;row+=step)for(let col=x;col<=x+size;col+=step){
   const i=row*(n+1)+col,j=i+step*(n+1);
   bounds.expandByPoint(point.fromBufferAttribute(position,i));
   if(col===x+size||row===z+size)continue;
   index[k++]=i;index[k++]=j;index[k++]=i+step;
   index[k++]=j;index[k++]=j+step;index[k++]=i+step;
  }
  geo.setIndex(new T.BufferAttribute(index,1));
  geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  const mesh=new T.Mesh(geo,turf.material);
  mesh.name=turf.name;
  return mesh;
 }
 overview.push(tile(0,0,n,2));
 for(let z=0;z<n;z+=side)for(let x=0;x<n;x+=side)close.push(tile(x,z,side,1));
}

function cropModel(model){
 const overview=[],close=[],profiles=new Map();
 for(const mesh of model.children){
  if(mesh.userData.terrain){splitTerrain(mesh,overview,close);continue;}
  if(mesh.isInstancedMesh){
   const a=mesh.instanceMatrix.array;
   mesh.userData.detail=true;
   for(let i=0;i<a.length;i+=16){
    if(Math.max(hypot(a[i],a[i+1],a[i+2]),hypot(a[i+4],a[i+5],a[i+6]),hypot(a[i+8],a[i+9],a[i+10]))>=1.1){
     mesh.userData.detail=false;break;
    }
   }
   const full=mesh.geometry,distant=full.userData.distant;
   if(distant){
    const pair={full,distant};
    profiles.set(full,pair);profiles.set(distant,pair);
   }
   if(mesh.count>350){splitBatch(mesh,overview,close);continue;}
  }
  overview.push(mesh);close.push(mesh);
 }
 model.clear();
 model.add(...overview);
 model.userData={overview,close,profiles,current:overview,anchors:model.userData.anchors,shadows:model.userData.shadows};
}

function updateDetail(model,units){
 const layout=model.userData;
 // Hysteresis prevents repeated transitions when a pinch ends near a boundary.
 const detailed=units<(layout.detailed?.56:.48);
 const extent=units*Math.max(w,h);
 const level=extent<(layout.current===layout.close?240:205)?layout.close:layout.overview;
 if(layout.current===level&&layout.detailed===detailed)return;
 if(layout.current!==level){
  model.clear();model.add(...level);layout.current=level;
 }
 layout.detailed=detailed;
 function apply(mesh){
  const pair=layout.profiles.get(mesh.geometry);
  if(!pair)return;
  const next=detailed?pair.full:pair.distant;
  if(mesh.geometry!==next){
   mesh.geometry=next;
   mesh.boundingSphere=null;
  }
 }
 for(const mesh of level){
  if(mesh.userData.detail)mesh.visible=detailed;
  apply(mesh);
 }
 if(editor)refreshEditSelection();
 else for(const mesh of selection.children)apply(mesh);
}
