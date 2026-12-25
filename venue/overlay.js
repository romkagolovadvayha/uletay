// Screen-space overlays stay legible at all pitch angles. Only visible labels
// have DOM nodes; the underlying polygons are always individually selectable.
const ctx=paths.getContext('2d'), labels=new Map();
function indexPlaces(){
  const pitches = site.places.filter(p=>p.number);
  for(const t of site.places){
    t.key=t.kind+':'+t.id;
    t.caption=t.number;
    const points=t.parts.flat(2);
    t.radius=points.reduce((r,[x,z])=>Math.max(r,hypot(t.x-x,t.z-z)),0);
  }
  const groups=new Map();
  // Motorhomes have alphanumeric labels and no numeric bookingGroup.
  for(const p of pitches)if(!p.group&&/^A\d+$/.test(p.number))p.group='A1–A12';
  for(const p of pitches)if(p.group){
    if(!groups.has(p.group))groups.set(p.group,[]);
    groups.get(p.group).push(p);
  }
  site.blocks=[...groups].map(([group,cells])=>{
    const id=group.split('–')[0];
    cells.sort((a,b)=>Number(a.number.replace(/^A/,''))-Number(b.number.replace(/^A/,'')));
    const first=cells[0],end=cells[Math.max(0,Math.floor(cells.length/2)-1)];
    const dx=first.x-end.x,dz=first.z-end.z;
    return {id,kind:'group',key:'group:'+id,caption:group,name:'Ряд '+group,number:group,tint:'block',
      x:cells.reduce((s,p)=>s+p.x,0)/cells.length, z:cells.reduce((s,p)=>s+p.z,0)/cells.length,
      angle:-Math.atan2(dx<0?-dz:dz,Math.abs(dx))};
  });
  // Smaller objects win taps inside larger zones. Preserve the same order for keyboard users.
  site.places.sort((a,b)=>Number(!!b.number)-Number(!!a.number)||a.radius-b.radius);
}
function seg(points,close=false){
  let drawing=false;
  for(const [x,z] of points){
    const [u,v,k]=project(x,z,.22);
    if(Math.abs(k)>=1){drawing=false;continue;}
    if(drawing)ctx.lineTo(u,v);
    else ctx.moveTo(u,v);
    drawing=true;
  }
  if(close)ctx.closePath();
}
function stroke(width,color,dash=[]){
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
}
// At overview scale a cabin can be narrower than a single pixel.
function highlightPlace(t,x,y,mpp){
  if(t.parts.length&&t.radius/mpp>=18&&modelFilters.has(site.filter))return;
  circle(x,y,9,'#ffd40045');
  circle(x,y,5,'#ffda00','#392905',1.4);
}
function placeButton(t,x,y,used){
  if(state.picking || t.hidden)return;
  const name=t.stage&&state.live?.[t.stage]?t.name+' · '+state.live[t.stage]:t.name;
  let label=labels.get(t.key);
  if(!label||label.details!==name){
    label?.node.remove();
    label=buildLabel(t,name);labels.set(t.key,label);
    label.node.setAttribute('aria-label',name);
    label.node.className='target';
  }
  label.node.hidden=false;
  label.node.style.transform='translate3d('+Math.round(x-12)+'px,'+Math.round(y-12)+'px,0)';
  used.add(t.key);
}
function circle(u,v,r,fill,line,width=1){
  ctx.beginPath();ctx.arc(u,v,r,0,2*PI);ctx.fillStyle=fill;ctx.fill();
  if(line)stroke(width,line);
}
function userMarker(){
  if(!state.user)return;
  const [x,z]=state.user,[u,v,k]=project(x,z,.24);
  if(Math.abs(k)>=1)return;
  if(state.accuracy>0)circle(u,v,clamp(state.accuracy/scale(),12,160),'#3486ff30','#4491ff8a');
  circle(u,v,9,'#2973fb','#fff',3);circle(u,v,3,'white');
}
function renderRoutes(){
  const routes=state.routes||[];
  if(!routes.length)return;
  for(const segment of routes){
    ctx.beginPath();seg(segment.points);
    stroke(10,'#130f2270');stroke(8,'white');stroke(5,'#2564e6',segment.kind==='connector'?[4,5]:[]);
  }
  const last=routes[routes.length-1].points;
  for(const [i,point] of [routes[0].points[0],last[last.length-1]].entries()){
    const [u,v,k]=project(...point,.25);if(Math.abs(k)>=1)continue;
    circle(u,v,12,i?'#ffda00':'#225cc2','#fff',2.5);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=i?'#1f1621':'white';
    ctx.font='800 13px Festival, sans-serif';ctx.fillText(i?'Б':'А',u,v+.5);
  }
}
function buildLabel(t,details){
  const node=document.createElement('button');
  node.setAttribute('aria-label',t.name);
  node.dataset.place=t.id;
  const title=document.createElement('span');
  title.className='title';node.append(title);
  node.addEventListener('click',()=>{
    if(state.picking||t.kind==='saved')return;
    cancelTap();
    if(t.kind==='group')emit('group',{id:t.id,kind:t.kind});
    else choosePlace(t);
  });
  pins.append(node);
  return {node,title,details};
}
const pictures = new Map();
async function receivePicture(packet){
  if(!/^data:image\/(jpeg|png|webp|gif|avif);base64,/i.test(packet.src))return;
  pictures.set(packet.id,packet);
  try{
    packet.image=await loadImage(packet.src);
    requestDraw();
  }catch{ /* Unknown image format on this device. */ }
}
function drawPictures(){
  for(const {id,points,opacity,image} of pictures.values()){
    if(!image || (id!=='festival-plan'&&!site.places.some(p=>'image-'+p.id===id)))continue;
    const corners=points.map(p=>project(...p));
    if(corners.some(p=>Math.abs(p[2])>=1))continue;
    // Map a square onto the projected quadrilateral in two clipped triangles.
    for(const side of [0,2]){
      const [x,y]=corners[side],right=corners[side===0?1:3],down=corners[side===0?3:1];
      ctx.save();ctx.globalAlpha=clamp(opacity,0,1);
      ctx.transform(right[0]-x,right[1]-y,down[0]-x,down[1]-y,x,y);
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1,0);ctx.lineTo(0,1);ctx.closePath();ctx.clip();
      if(side===2){ctx.translate(1,1);ctx.scale(-1,-1);}
      ctx.drawImage(image,0,0,1,1);ctx.restore();
    }
  }
}
// Test the nearest free positions first. In landscape the long line of
// camping rows runs horizontally, so separate neighbouring labels vertically.
const blockOffsets=[[0,0]];
for(const dx of [0,34,66,100,134,168,201])for(const dy of [0,23,46,69]){
  if(!dx&&!dy)continue;
  for(const x of (dx?[dx,-dx]:[0]))for(const y of (dy?[dy,-dy]:[0]))blockOffsets.push([x,y]);
}
blockOffsets.sort(([x,y],[u,v])=>x*x+y*y-u*u-v*v);
function overlay(){
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  ctx.lineJoin='round';ctx.lineCap='round';drawPictures();
  const mpp=scale(),selected=selectedPlace(),filtered=site.filter!=='all',route=state.routes?.length;
  const v=usable(),taken=[],used=new Set(),bottom=h-v.bottom;
  if(state.sidePanel)taken.push([v.width,v.top,w,bottom]);
  if(!north.hidden)taken.push([w-60,12,w,58]);
  if(!state.picking&&!route&&!selected)taken.push([w-66,h-(state.bottom??10)-54,w,h]);
  const visible=(x,y,pad)=>x>=-pad&&y>=-pad&&x<=w+pad&&y<=h+pad;
  // Retain the same numbered row when switching to placing a car or tent.
  // While picking, its labels pass pointer events through to the ground.
  const blockView=site.filter==='autocamp' && !route && !selected;
  const block=blockView&&cameraIntent?.type==='fit'&&site.blocks?.find(t=>t.id===state.pitchGroup);
  const queue=blockView&&!block&&mpp>.32?[...(site.blocks??[])]:[];
  for(const t of site.places){
    if(route)continue;
    const chosen=t===selected;
    if(t.number&&!chosen&&((!block&&mpp>.32)||(block&&t.group!==block.caption)))continue;
    if(blockView&&!t.number)continue;
    const [u,b,k]=project(t.x,t.z);
    if(Math.abs(k)>=1||!visible(u,b,Math.max(50,t.radius/mpp)))continue;
    if(t.number){
      if(t.hidden||(!chosen&&!block&&mpp>.206))continue;
      if(chosen)queue.unshift(t);else queue.push(t);
      continue;
    }
    if(!selected&&filtered)highlightPlace(t,u,b,mpp);
    if(chosen&&!focusedObject)circle(u,b,6,'#ffda00','#392905',1.4);
    if(visible(u,b,0))placeButton(t,u,b,used);
  }
  const personal=[...(state.saved||[]),{kind:'meeting',point:state.meeting}];
  for(const {kind,point} of personal){
    if(route||selected||filtered||state.picking)continue;
    if(!point)continue;
    const name=kind==='meeting'?'Место встречи':kind==='car'?'Моя машина':'Моя палатка';
    queue.unshift({kind:'saved',tint:'saved',name,caption:name,key:kind,id:kind,symbol:kind==='meeting'?'pin':kind,x:point[0],z:point[1]});
  }
  if(state.pin&&!route){
    const [u,b,k]=project(...state.pin,.24);
    if(Math.abs(k)<1){
      circle(u,b,10,'#ffda00','#1d1724',2);
      circle(u,b,3,'#1d1724');
    }
  }
  renderRoutes();userMarker();
  if(lastTap?.point&&!lastTap.preview){
    const [u,b,k]=project(...lastTap.point,.24);
    if(Math.abs(k)<1)circle(u,b,6,'#ffda00','#392905',1.4);
  }
  const hits=(box,r,pad)=>box[2]+pad>r[0]&&box[0]-pad<r[2]&&box[1]<r[3]+pad&&box[3]+pad>r[1];
  for(const t of queue){
    const chosen=selected===t,number=t.number;
    const [x,y,k]=project(t.x,t.z);
    if(Math.abs(k)>=1||x<-4||x>w+4||y<v.top-5||y>bottom+9)continue;
    const title=t.caption;
    const dense=number&&t.kind!=='group'&&!chosen&&mpp>.102&&(!block||block.id==='267'||(w<365&&block.id==='A1'));
    const cls=['mark',t.tint,dense?'dense':'',chosen?'active':'',number?'num':''].filter(Boolean).join(' ');
    const key=t.key;
    const fontSize=dense?(w<360?8:9):number&&chosen?13:11;
    const details=[cls,title,t.name,fontSize].join('|');
    let label=labels.get(key);
    if(label&&details!==label.details){label.node.remove();labels.delete(key);label=null;}
    if(!label){
      label=buildLabel(t,details);labels.set(key,label);
      label.node.className=cls;label.title.textContent=title;
      ctx.font='700 '+fontSize+'px Festival, Arial, sans-serif';
      const maxText=ctx.measureText(title).width;
      label.width=Math.min(195,Math.ceil(maxText+(dense?2:t.kind==='group'||!number?15:7)));
      if(dense&&block?.id==='267')label.width=Math.min(label.width,Math.floor((w-26)/15.5)-1);
      label.height=number?(dense?18:chosen?25:21):28;
      label.node.style.fontSize=fontSize+'px';label.node.style.width=label.width+'px';label.node.style.height=label.height+'px';
      if(t.kind==='saved')label.node.style.pointerEvents='none';
    }
    const cw=label.width,ch=label.height;
    let left=clamp(x-cw/2,4,w-cw-4),top=number?y-ch/2:y-ch-10,box;
    const group=t.kind==='group';
    const shifts=group?blockOffsets
      :!number?[[0,0],[0,-20],[0,-38],[0,48],[39,0],[-39,0],[36,-35],[-36,-35],[0,82],[0,-72]]
      :[[0,0]];
    for(const [dx,dy] of shifts){
      const b=[left+dx,top+dy,left+cw+dx,top+ch+dy];
      if(!chosen && (b[0]<3||b[2]>w-3||b[1]<v.top-3||b[3]>bottom+4||taken.some(r=>hits(r,b,number?.5:4))))continue;
      left+=dx;top+=dy;box=b;break;
    }
    if(!box)continue;
    if(!number)circle(x,y,4,'#3160c4','white',1.5);
    taken.push(box);used.add(key);
    label.node.style.transform='translate3d('+Math.round(left)+'px,'+Math.round(top)+'px,0)';
    label.node.style.pointerEvents=state.picking||t.kind==='saved'?'none':'auto';
    label.node.tabIndex=state.picking?-1:0;
    label.node.hidden=false;
  }
  for(const [key,label] of labels)if(!used.has(key))label.node.hidden=true;
}
function inside([x,z],ring){
  let match=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[c,d]=ring[i];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)match=!match;
  }
  return match;
}
function tapTarget(x,y){
  const point=unproject(x,y);
  if(!point)return;
  if(!state.picking){
    const hit=pickObject(x,y);
    if(hit)return {point,place:hit.place,hit};
    let nearest=null,distance=site.filter==='all'?9:20;
    for(const t of site.places){
      if(t.number||t.area||t.hidden)continue;
      const [u,v,k]=project(t.x,t.z);
      const d=hypot(u-x,v-y);
      if(Math.abs(k)<1&&d<distance){distance=d;nearest=t;}
    }
    const first=nearest||site.places.find(t=>!t.area&&containsPoint(t,...point));
    if(first)return {point,place:first};
  }
  return {point};
}
function tap({point,place,hit}){
  if(place)choosePlace(place,hit);
  else emit('tap',{x:point[0],z:point[1]});
}
