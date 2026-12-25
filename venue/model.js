// Местная система. +X восток, +Z юг. Один шаг сетки ≈ 0,98 м.
const PI=Math.PI, sin=Math.sin,cos=Math.cos, atan=Math.atan2, hypot=Math.hypot, clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function land(x,z){
 let u=clamp((x+500)/20,0,99.999),v=clamp((z+375)/20,0,99.999),i=Math.floor(u)+101*Math.floor(v);
 u%=1;v%=1;return ((dem[i]*(1-u)+dem[i+1]*u)*(1-v)+(dem[i+101]*(1-u)+dem[i+102]*u)*v)*.1
}
const stages=[
 {x:758,z:655,a:-1.683,w:20,h:15.8,d:16,wing:8.2,foh:38,name:'Сцена РЕН ТВ',color:'#2879ff'},
 {x:574,z:859,a:-2.06,w:17.5,h:13.8,d:14,wing:6.4,foh:33,name:'Южная сцена',color:'#ef2457'},
 {x:382,z:600,a:.955,w:14.8,h:12.45,d:12,wing:4.05,foh:26,name:'Западная сцена',color:'#9b52ff'}
];
function height(x,z){
 let y=land(x,z);
 for(const s of stages){
  const dx=x-s.x,dz=z-s.z;
  // The entire flattened area and its transition fit inside this radius.
  if(Math.abs(dx)>55||Math.abs(dz)>55)continue;
  const r=Math.max(Math.abs(dx*cos(s.a)-dz*sin(s.a))-(s.w/2+s.wing+4),Math.abs(dx*sin(s.a)+dz*cos(s.a)+5)-12);
  if(r<16){let t=clamp(r/16,0,1);y=land(s.x,s.z)+(y-land(s.x,s.z))*t*t*(3-2*t)}
 }
 return y
}
function frame(x,z,a=0,y=height(x,z),objectId=0){return {x,z,y,a,c:cos(a),s:sin(a),objectId}}
function loc(f,l,b,a=0,h=0){return frame(f.x+f.c*l+f.s*b,f.z-f.s*l+f.c*b,f.a+a,f.y+h,f.objectId)}
function at(f,l,b,a=0){let g=loc(f,l,b,a);g.y=height(g.x,g.z);return g}
const deck=2.22,stairLen=5.28,sideDoor=-4.38,railOffset=1.27;
const wingEnd=s=>s.w*.5+3.45+s.wing;
const stairTop=s=>wingEnd(s)-stairLen;
function stairEntry(f){return at(f,wingEnd(f)+2.42,sideDoor,PI/2)}
function local(f,p){let x=p.x-f.x,z=p.z-f.z;return [x*f.c-z*f.s,x*f.s+z*f.c]}
function buildMap(T,makeCanvas,paint,soil,baked){
 const layout=placements(baked);
 const marks=[],life={solids:[],vendors:[],wc:[],water:[],showers:[],camps:[]};
 const plan=planCamps(life.camps,layout);
 life.aisles=[];
 const block=(f,w,d)=>{if(paint)life.solids.push({...f,w:w*.5,d:d*.5,category})};life.roads=[];

 const scene=new T.Group(), batches=new Map(),mats=new Map(),stats={};scene.name='УЛЕТАЙ 2026';scene.userData.life=life;
 let state=20120708, R=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296),rr=(a,b)=>a+(b-a)*R(),pick=a=>a[Math.floor(R()*a.length)];
 const matPlain=new T.MeshLambertMaterial({side:T.DoubleSide}),lit=new T.MeshBasicMaterial({side:T.DoubleSide});
 let category='Архитектура',filter='';
 // A frame and its descendants share the same selection across all meshes.
 // Start a new ID for each independent object. Zero is scenery.
 // IDs are persisted in festivalMap.venueObjects. Keep the original draw
 // order for numbered objects and reserve independent ranges for scenery.
 let lastObject=0,nextTree=30000,nextFence=50000,nextProp=60000;
 const anchors=new Map();
 scene.userData.anchors=anchors;
 function selectable(f,name,kind,id=++lastObject){
  f.objectId=id;
  if(name||kind)anchors.set(id,{x:f.x,z:f.z,name,kind});
  return f;
 }
 const shades=new Map(),tinted=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const tmp=new T.Object3D(),cube=new T.BoxGeometry(),sheet=new T.PlaneGeometry(),pole=new T.CylinderGeometry(.5,.5,1,7),ball=new T.IcosahedronGeometry(.5,0),cone=new T.ConeGeometry(.5,1,7),cap=new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(PI/4);
 function put(geo,f,l,y,b,w,h,d,col,mat=matPlain,rot=0,tilt=0,roll=0){
  // Keep filters separate even when services share a material and shape.
  let key=category+'_'+filter+'_'+geo.id+'_'+mat.id, a=batches.get(key);
  if(!a){a={geo,mat,xyz:[],col:[],objects:[],category,filter};batches.set(key,a)}
  a.objects.push(f.objectId);
  if(!Number.isFinite(f.y+y)|| !Number.isFinite(f.x+l+b)||!Number.isFinite(w+h+d))throw new Error('Invalid model data: '+category);
  const x=f.x+l*f.c+b*f.s,z=f.z-l*f.s+b*f.c;
  // Most instances only rotate around the vertical axis. Reuse the frame's
  // rotation directly, without allocating and composing quaternions per prop.
  if(!tilt&&!roll&&!rot){
   a.xyz.push(w*f.c,0,-w*f.s,0, 0,h,0,0, d*f.s,0,d*f.c,0, x,f.y+y,z,1);
  }else{
   tmp.position.set(x,f.y+y,z);tmp.rotation.set(tilt,f.a+rot,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
   a.xyz.push(...tmp.matrix.elements)
  }
  let color=shades.get(col);
  if(!color){color=new T.Color(col);shades.set(col,color)}
  a.col.push(color.r,color.g,color.b)
 }
 const box=(f,...v)=>put(cube,f,...v),tube=(f,...v)=>put(pole,f,...v);
 function rod(f,p,q,r,col){const [x,y,z]=p,dx=q[0]-x,dy=q[1]-y,dz=q[2]-z,len=hypot(dx,dy,dz);put(cube,f,x+dx/2,y+dy/2,z+dz/2,r,len,r,col,matPlain,atan(dx,dz),Math.acos(dy/len))}
 function draw(id,w,h,fn,litUp=false,alpha=false){
  if(mats.has(id))return mats.get(id);
  const c=makeCanvas(w,h),ctx=c.getContext('2d');fn(ctx,w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const m=new (litUp?T.MeshBasicMaterial:T.MeshLambertMaterial)({map:tex,side:T.DoubleSide,alphaTest:alpha?.4:0});
  m.name=id;mats.set(id,m);return m
 }
 function type(g,t,x,y,w,h,ink,font='Arial'){
  g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;g.font='900 '+h+'px "'+font+'", Arial, sans-serif';g.translate(x,y);g.scale(w/Math.max(1,g.measureText(t).width),1);g.fillText(t,0,h*.035);g.restore()
 }
 function sign(f,x,y,b,w,h,str,ink='#fff',bg='#181e29',rot=0,bright=false){
  let m=draw(str+ink+bg+bright,512,112,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);type(g,str,W/2,H/2,W*.89,H*.79,ink,'Arial Black')},bright);
  put(sheet,f,x,y,b,w,h,1,0xffffff,m,rot)
 }

 const texSize=4096, span=1600, ppm=texSize/span;
 const cloth=['#f5f4e9','#edf3f6','#e8ece8','#f7f5eb','#d8ddd5','#3972b7','#c83f3c','#e4c078','#294b7b','#f4f3ea','#222733'];
 // The ground atlas is rendered just once during packaging.
 let g=null;
 if(paint){
  g=soil.getContext('2d');g.scale(ppm,ppm);g.translate(300,175);
  g.fillStyle='#98a863';g.fillRect(-300,-175,1600,1600)
 }
 function path(pts,w,c,closed=false){
  if(!paint)return;
  g.beginPath();for(let i=0;i<pts.length;i+=2)i?g.lineTo(pts[i],pts[i+1]):g.moveTo(pts[i],pts[i+1]);
  if(closed){g.closePath();g.fillStyle=c;g.fill()}else{g.strokeStyle=c;g.lineWidth=w;g.lineJoin=g.lineCap='round';g.stroke()}
 }
 const area=(pts,c)=>path(pts,0,c,true);
 function ellipse(x,z,w,d,a,color){
  if(!paint)return;g.fillStyle=color;g.beginPath();g.ellipse(x,z,w/2,d/2,-a,0,PI*2);g.fill()
 }
 function shadow(f,w,d,h,k=.32){
  if(!paint)marks.push([f.objectId,f.x,f.z,w,d,f.a,h,k]);
 }
 function road(p,w,kind=0){if(paint)life.roads.push({p,w,kind});
  path(p,w*1.48,'#89734b35');path(p,w*1.22,'#ac90665c');
  path(p,w,kind===1?'#777671':kind===2?'#b4a37795':'#c6ac82');
  path(p,w*.77,kind===1?'#636567':kind===2?'#96865b83':'#cdb48c');
  if(kind===1||w<2)return;
  for(let i=2;i<p.length;i+=2){let x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,L=hypot(dx,dz);
   for(let j of [-1,1]){let u=j*dz/L*w*.31,v=-j*dx/L*w*.31;path([x+u,z+v,x+dx+u,z+dz+v],Math.min(.85,w*.2),kind===2?'#d8c49380':'#8972524a')}
  }
 }
 const edge=[290,-180,1180,-180,1070,65,1015,130,975,219,945,301,941,359,919,386,880,400,872,489,875,575,854,645,823,684,802,726,759,743,742,788,695,798,657,833,626,921,604,954,565,964,480,1117,421,1173,350,1290,231,1410,-265,1420,-290,-150];
 area([1300,-175,1300,1450,254,1440,373,1240,495,1110,574,979,678,946,747,859,847,789,997,586,1066,443,1153,276,1277,-175],'#ceb364');
 area([1300,680,1300,1425,495,1425,662,1141,780,1097,960,925],'#b59959');
 area(edge,'#91a45b');
 area([-300,80,74,237,196,390,203,632,124,1113,-300,1357],'#899d58');
 area([-300,-175,303,-175,182,113,-79,170,-300,86],'#bdad6b');
 if(paint){
  for(let i=0;i<650;i++)path([980+i,430,200+i,1530],i%12===0?1.5:.6,i%12===0?'#80592816':'#ffeeb019');
  for(let i=0;i<9000;i++){let x=R()*1600-300,z=R()*1600-175;ellipse(x,z,rr(4,44),rr(1,10),.3,pick(['#e4b85e12','#4359240b','#e6e2aa17']))}
  state=20120708
 }
 const freeway=[-350,36,-100,233,100,384,146,426,166,454,181,483,199,537,222,621,234,677,248,828,263,1000,308,1480];
 road(freeway,13);road(freeway,8.5,1);
 if(paint){g.setLineDash([5,6]);path(freeway,.23,'#f3edc6');g.setLineDash([])}
 const north=[384,673,411,631,443,589,491,538,510,521,536,509,653,470,775,429,865,402];
 const outer=[865,404,855,504,842,573,827,609,807,637,773,653,729,673,663,692];
 const loop=[414,1091,442,1084,465,1052,489,1026,563,958,588,927,615,857,641,829,692,795,738,783,753,745,788,732,817,688,847,644,862,580,858,519,868,403,919,379,932,351,957,230,1016,51];
 const avenue=[235,680,279,681,333,699,368,705,400,700,501,710,624,724,670,730,741,739];
 road(loop,5);road(avenue,8);road(north,7.4);road(outer,4.6,2);
 // The visitor graph uses a narrower lane between the straight and angled
 // pitch blocks. Keep that lane clear all the way to the motorhome access.
 road([369,706,375,811,387.9,951],4.1);
 road([387.9,951,390,974,393.5,1011.5,395.6,1034.5,398.8,1069.3,405.7,1081.7,414,1091],2.25);
 road([405.7,1081.7,400,1086.1,362.6,1127.4,357.2,1130.7],2.3,2);
 road([393.5,1011.5,399.1,1008,404.2,1004.5,422.7,997.6],1.8,2);
 road([395.6,1034.5,406.4,1027.6,440.9,1016.4,443.1,1015.5],1.8,2);
 // Additional open faces of the angled ticket rows. The visitor router
 // derives these same approaches from the pitch corners and main aisle.
 road([390.49,979.15,391.49,978.82,398.68,975.53],1.8,2);
 road([391.57,990.86,394.28,989.96,401.46,986.67],1.8,2);
 road([394.47,1022.38,397.65,1021.33,425.67,1008.49],1.8,2);
 road([396.83,1047.97,404.5,1045.42,446.41,1026.22],1.8,2);
 road([398.8,1069.3,412.4,1071,429.4,1074,442.3,1054.3],2.1,2);
 road([392,699,404,710,480,750,572,793,608,809],5.5);
 road([653,727,625,761,606,807,597,828,568,860],7);
 road([394,673,427,667,624,690,691,681,755,654],17);
 road([388,671,369,707],8);
 road([406,643,427,634,617,655,627,545,806,522,844,522],3.7,2);
 road([394,663,384,627,367,590],4,2);
 road([629,686,754,608],2,2);
 road([171,558,284,548,344,529],5);road([95,349,173,316,203,307],4);
 road([248,755,312,748,372,755],6);road([236,682,178,686,126,665],6);
 road([214,584,162,595,93,570],5);road([248,766,152,780],4);
 for(const s of stages){let f=frame(s.x,s.z,s.a),p=at(f,0,32);ellipse(p.x,p.z,s.w*5.2,83,s.a,'#87745355');ellipse(p.x,p.z,s.w*4.65,79,s.a,'#9679534a');ellipse(p.x,p.z,s.w*3.1,69,s.a,'#9074584a');let q=at(f,0,15);ellipse(q.x,q.z,s.w*2.7,37,s.a,'#ae896c77')}
 ellipse(392,673,83,56,.2,'#b99b789c');
 // Geometry shared by thousands of small instances
 function surface(pts,indices){
  let h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(pts,3));h.setIndex(indices);h.computeVertexNormals();return h
 }
 // A profile is a stack of rings [height, xRadius, zRadius, shade, zOffset].
 // Each tree, tent or parked car needs only one instance matrix and colour.
 // Shared vertex colours supply the folds, entrance and windows without maps.
 function profile(rings,n,door=false){
  const positions=[],colors=[];
  const loops=rings.map(([y,rx,rz,,offset=0])=>Array.from({length:n},(_,j)=>{
   const a=(j+.5)*PI*2/n;
   return [sin(a)*rx,y,cos(a)*rz+offset]
  }));
  for(let i=1;i<loops.length;i++){
   const lower=loops[i-1],upper=loops[i],shade=rings[i][3]??1;
   for(let j=0;j<n;j++){
    const k=(j+1)%n;
    const tone=door&&k===0&&i<=2?.13:shade;
    const vertex=p=>{positions.push(...p);colors.push(tone,tone,tone)};
    vertex(lower[j]);vertex(lower[k]);vertex(upper[j]);
    if(rings[i][1]){vertex(lower[k]);vertex(upper[k]);vertex(upper[j])}
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();return geometry
 }
 const fly=profile([[-.06,.55,.55],[.37,.49,.49,.84],[.77,.32,.32],[1,0,0,1.12]],6,true);
 const vehicle=profile([[.04,.60,.57],[.21,.60,.57,.15],[.23,.70,.70],[.55,.70,.70],
  [.56,.66,.49,1,-.04],[.89,.60,.38,.16,-.06],[.91,0,0,1,-.06]],4);
 const broadleaf=profile([[-.08,.03,.03],[.20,.03,.03,.35],[.47,.55,.55,.65],
  [.84,.41,.39,1,.05],[1.075,0,0,1.18,.05]],5);
 const evergreen=profile([[-.08,.035,.035],[.18,.035,.035,.38],[.22,.54,.54,.57],
  [.73,.25,.25,.88],[1.18,0,0,1.15]],5);
 // Distant silhouettes keep the full footprint, orientation and colour. The
 // small windows, side folds and tree trunks become subpixel at this scale.
 fly.userData.distant=profile([[-.06,.55,.55],[.70,.36,.36,.93],[1,0,0,1.12]],4,true);
 vehicle.userData.distant=profile([[.04,.70,.70],[.55,.70,.70],[.91,0,0,.73,-.06]],4);
 broadleaf.userData.distant=profile([[-.08,.03,.03],[.47,.55,.55,.65],[1.075,0,0,1.12,.05]],5);
 evergreen.userData.distant=profile([[-.08,.035,.035],[.22,.54,.54,.57],[1.18,0,0,1.04]],5);
 const roof=surface([-.5,0,-.5,.5,0,-.5,-.5,0,.5,.5,0,.5,0,1,-.5,0,1,.5],[2,5,4,2,4,0,5,3,1,5,1,4,2,3,5,1,0,4]).toNonIndexed();roof.computeVertexNormals();
 const colors=['#e9dfc5','#aebfbc','#6f8867','#687869','#6f8450','#bbc7bc','#527670','#2f99a1','#448aba','#167bb0','#325697','#488b70','#426956','#295c73','#dadbe0','#cad8c7','#526060','#558996','#da8543','#9b6b48','#448765','#649395','#c2bc9e','#374951','#3386bd','#85aba6'];
 function tent(f,col=pick(colors),compact=false){
  selectable(f,filter==='autocamp'?'Палатка':undefined);
  const w=compact?1.88:2.56,d=compact?2.22:2.84,h=compact?1.2:1.54;
  stats.tents=(stats.tents||0)+1;
  block(f,w*.89,d*.89);shadow(f,w,d,h,.43);put(fly,f,0,0,0,w,h,d,col,tinted)
 }
 function marquee(f,w,d,h=2.2,col='#fff9ed',walls=false){
  selectable(f,undefined,filter==='stage'?'building':filter||'custom');
  if(paint)block(f,w*.96,d*.96);put(cap,f,0,h+.5,0,w,1.15,d,col);box(f,0,h-.12,0,w,.26,d,col);
  for(let i of [-1,1])for(let j of [-1,1])box(f,i*(w*.5-.09),h*.5-.06,j*(d*.5-.09),.068,h+.32,.068,0xc0c4c0);
  if(walls){block(f,w,d);box(f,0,h*.44,0,w*.97,h*1.09,d*.97,col)}
  shadow(f,w*1.28,d*1.24,h,.38)
 }
 function car(f,camper=false,color){
  // Consume the same random choices even if a car is skipped. This preserves
  // all later positions, including the tents and cars at numbered pitches.
  const col=color||pick(['#b3bfc6','#f6f3eb','#d9ddda','#273342','#4c6066','#edf1ee','#e4e6e2','#cad0cc','#9a4641','#464a51','#3d5067','#9ba6a9','#dbdcd1']);
  const w=camper?2.45:1.88,d=camper?6.6:rr(4.05,4.8);
  if(filter==='parking'&&!layout.accept(()=>!inWoods(f,w,d)))return;
  if(camper)selectable(f,'Автодом',filter==='autocamp'?'autocamp':'building');else selectable(f,filter==='autocamp'?'Автомобиль':undefined);
  stats.cars=(stats.cars||0)+1;
  block(f,w,d);shadow(f,w*1.38,d*1.22,1.5,.45);
  if(!camper){put(vehicle,f,0,0,0,w,1.76,d,col,tinted);return}
  box(f,0,.67,0,w,.82,d,col);box(f,0,1.22,-.16,w*.945,.58,d*.69,0x233541);box(f,0,1.55,-.26,w*.89,.13,d*.53,col);
  box(f,0,1.61,-.62,w,2.4,5.25,col);box(f,0,2.03,-.74,w+.02,.65,2.9,0x445661);
  for(let j of [-1,1])box(f,0,.35,j*d*.305,w+.04,.61,.62,0x273033);
  box(f,0,.74,-d/2,w*.93,.2,.04,0x8c3424);box(f,0,.81,d/2,w*.96,.17,.04,0xf2e5bb)
 }
 function inside(x,y,p){let ok=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if(((p[i+1]>y)!=(p[j+1]>y))&&(x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i]))ok=!ok;return ok}
 function scatter(poly,spacing,fn){
  let u=poly.filter((v,i)=>i%2===0),v=poly.filter((v,i)=>i%2===1);
  for(let i=0,z=Math.min(...v);z<=Math.max(...v);z+=spacing,i++)for(let x=Math.min(...u)+i%2*spacing*.5;x<=Math.max(...u);x+=spacing){let X=x+rr(-.3,.3)*spacing,Z=z+rr(-.3,.3)*spacing;if(layout.accept(()=>inside(X,Z,poly)))fn(X,Z)}
 }
 function line(x,z,X,Z,step,fn){
  const n=Math.max(1,Math.round(hypot(X-x,Z-z)/step)),a=atan(z-Z,X-x);
  for(let i=0;i<n;i++){let t=(i+.5)/n;fn(frame(x+(X-x)*t,z+(Z-z)*t,a),i,n,hypot(X-x,Z-z)/n)}
 }
 function along(p,step,fn){for(let i=2;i<p.length;i+=2)line(p[i-2],p[i-1],p[i],p[i+1],step,fn)}

 category='Лесополосы';
 // Index the tree centres. One neighbouring cell in any direction covers
 // even the largest crown and the entire length of a parking space.
 const treeCells=new Map(),cell=(x,z)=>Math.floor(x/16)+4096*Math.floor(z/16);
 function tree(x,z,k=1){
  let f=frame(x,z,R()*6.28);f.objectId=++nextTree;block(f,.35,.35);let h=rr(7.5,15)*k,w=h*rr(.48,.74);
  shadow(f,w*1.14,w*1.22,h,.36);
  const pine=R()<.25;
  if(!layout.replay){
   const key=cell(x,z);
   f.radius=w*(pine?.54:.55);
   if(!treeCells.has(key))treeCells.set(key,[]);
   treeCells.get(key).push(f);
  }
  if(pine){
   put(evergreen,f,0,0,0,w,h,w,pick([0x285742,0x39674b,0x28523c]),tinted)
  }else{
   const summer=R()<.52?[0x587d3c,0x557c38,0x436b42,0x527a40,0x6a8a43]:[0x487746,0x476f3e,0x467042,0x507239,0x578041];
   put(broadleaf,f,0,0,0,w,h,w,pick(summer),tinted)
  }
 }
 const woods=[[1024,-50,1150,-65,1024,303,1012,420,933,574,896,653,814,809,701,884,640,969,565,1008,461,1174,378,1243,458,1120,571,961,609,954,662,831,701,806,747,794,766,751,811,731,831,688,863,638,880,558,883,409,927,390,950,350,954,290],[-102,468,94,435,142,522,156,654,132,747,132,976,21,946,-112,761],[-246,151,192,-96,290,-113,-239,236],[-292,-83,-204,14,-276,486,-320,629],[252,1390,413,1260,640,1262,1162,1160,1350,1240,1310,1480,330,1470]];
 const woodBounds=woods.map(p=>{
  const xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2===1);
  return {p,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
 });
 for(const p of woods){
  area(p,'#465f39');scatter(p,8.35,(x,z)=>tree(x,z,rr(.84,1.31)))
 }
 for(let side of [-1,1])for(let b=0;b<5;b++){
  along(freeway,5.6,(f,i)=>{let p=at(f,rr(-1.3,1.3),side*(13+5.4*b+rr(-1.7,1.7)));if(Math.abs(p.z-681)<12||Math.abs(p.z-750)<8||Math.abs(p.z-558)<7||Math.abs(p.z-345)<6)return;tree(p.x,p.z,.87)})
 }
 for(let i=0;i<1750;i++){let a=R()*PI*2;let r=rr(740,790)/Math.max(Math.abs(cos(a)),Math.abs(sin(a)));tree(500+cos(a)*r,625+sin(a)*r,1.24)}
 category='Стоянки';filter='parking';
 // The largest ring of each crown is a regular pentagon. Project its
 // vertices and edge normals into the vehicle's local frame for a 2D
 // separating-axis test, including cars at the edges of parking lots.
 const rim=Array.from({length:5},(_,i)=>{
  const a=i*2*PI/5;
  return [sin(a),cos(a),sin(a+PI/5),cos(a+PI/5)]
 });
 function inWoods(f,w,d){
  const hw=w*.70*Math.SQRT1_2,hd=d*.70*Math.SQRT1_2,key=cell(f.x,f.z);
  // The shaded woodland also includes gaps between neighbouring crowns.
  const dx=Math.abs(f.c)*hw+Math.abs(f.s)*hd,dz=Math.abs(f.s)*hw+Math.abs(f.c)*hd;
  for(const {p,x0,x1,z0,z1} of woodBounds){
   if(f.x+dx<x0||f.x-dx>x1||f.z+dz<z0||f.z-dz>z1)continue;
   if(inside(f.x,f.z,p))return true;
   for(const l of [-hw,hw])for(const b of [-hd,hd]){
    if(inside(f.x+l*f.c+b*f.s,f.z-l*f.s+b*f.c,p))return true
   }
  }
  for(let i=key-4096;i<=key+4096;i+=4096)for(let j=i-1;j<=i+1;j++){
   const list=treeCells.get(j);
   if(!list)continue;
   trees:for(const t of list){
    const [x,z]=local(f,t),r=t.radius;
    if(Math.abs(x)>hw+r||Math.abs(z)>hd+r)continue;
    const c=t.c*f.c+t.s*f.s,s=t.s*f.c-t.c*f.s;
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const [nx,nz,vx,vz] of rim){
     const u=nx*c+nz*s,v=nz*c-nx*s;
     if(-x*u-z*v>r*cos(PI/5)+hw*Math.abs(u)+hd*Math.abs(v))continue trees;
     const px=x+r*(vx*c+vz*s),pz=z+r*(vz*c-vx*s);
     x0=Math.min(x0,px);x1=Math.max(x1,px);z0=Math.min(z0,pz);z1=Math.max(z1,pz)
    }
    if(x0<=hw&&x1>=-hw&&z0<=hd&&z1>=-hd)return true
   }
  }
  return false
 }
 function parking(poly,ang,spacing,density){
  const t=frame(430,650,ang),rows=[],cols=[];
  for(let b=-702;b<630;b+=spacing)rows.push(b);
  for(let l=-680;l<680;l+=3.28)cols.push(l);
  const spans=layout.parkingRows(rows,cols,(l,b)=>inside(t.x+t.c*l+t.s*b,t.z-t.s*l+t.c*b,poly));
  for(const [j,first,end] of spans)for(let i=first;i<end;i++){
   if(R()>density)continue;
   const l=cols[i],b=rows[j],a=t.x+t.c*l+t.s*b,z=t.z-t.s*l+t.c*b;
   car(frame(a+rr(-.35,.35),z+rr(-.33,.33),ang+(R()<.52?PI:0)+rr(-.08,.08)))
  }
 }
 parking([279,553,333,541,348,649,289,664],1.66,9,.84);
 parking([202,380,304,221,332,521,268,545,230,444],1.68,9.3,.73);
 parking([147,316,267,147,955,-103,961,-55,306,181,200,371],.366,9.4,.74);
 parking([72,389,97,414,156,545,168,648,89,601],1.89,9,.77);
 parking([136,693,187,702,239,1240,120,1240,112,942],1.66,9.5,.75);
 parking([300,711,353,722,364,809,320,811],1.67,9.1,.68);
 treeCells.clear();
 // Align the decoration with the projected ticket blocks. The data layer owns
 // identifiers, hit areas and numbers. Cars never indicate availability.
 category='Автокемпинг';filter='autocamp';
 for(let i=0;i<12;i++)car(frame(372+i*5.7,1140-i*4.45,.64),true,0xf5f2e9);
 function pitches(cols,x,z,dx,dz,sx,sz,compact=false){
  const a=atan(-dz,dx);
  for(let j=0;j<cols;j++)for(let side=0;side<2;side++){
   const f=frame(x+j*dx+side*sx,z+j*dz+side*sz,a);
   if(compact){
    if(side)tent(f,pick(colors),true);
    else car(f);
   }else{
    if(R()<.76)car(at(f,-1.12,0,rr(-.04,.04)));
    tent(at(f,1.12,rr(-.5,.5),side?PI:0),pick(colors),true);
   }
  }
 }
 for(let i=0;i<12;i++){
  const x=324.53+i*1.919+(i>=7?3.41:0),z=831.06+i*21-(i>=7?.53:0);
  const laneZ=822.5+i*21;
  road([x-6,laneZ+2,376.1+i*1.92,laneZ],2.7,2);
  pitches(10,x,z,4.987,-.389,-1.116,5.834);
 }
 road([342,1076,399.6,1074.5],2.7,2);
 pitches(3,393.48,981.73,2.461,-1.127,1.07,4.29,true);
 pitches(10,396.99,1012.87,2.825,-1.294,1.091,4.37,true);
 pitches(15,403.83,1036.97,2.809,-1.287,1.091,4.37,true);
 // Physical fixtures are aligned to the map via siteProjection.ts.
 // Reserve these positions before scattering the surrounding tents.
 const toiletsByLocation=[
  [337.2,207.7,10,.344],[494.8,121.6,10,.344],[636.5,69.9,10,.344],
  [921.1,98,7,-1.763],[916.2,311.3,7,-1.763],[884.5,426.9,12,-2.313],
  [807.6,455.7,10,-1.47],[853.7,542.3,24,-1.587],[806,686.8,9,-2.087],
  [540.5,938.8,20,-2.635],[433.3,1077,5,-2.365],[613,855.2,2,-1.925],
  [675.7,721.2,60,3.033],[441.4,712.5,10,3.04],[472.4,533,20,.818],
  [247.2,605.5,4,1.292],[814.3,502.8,3,3.05],[613.9,731.7,2,.08],[715.5,765.9,2,-.65]
 ];
 const waterTaps=[frame(837.6,574.3,-1.899),frame(634.4,819.8,-1.925),frame(440.1,1052.3,-2.635)];
 const showerBlocks=[frame(920.2,144.4,-1.763),frame(916.8,269.8,-1.763),frame(849.7,451.9,-1.975),frame(830.9,586.9,-1.587)];
 const aidStations=[frame(368.5,635.9,.98),frame(759.1,580.8,-.18),frame(635.9,714,3.03),frame(685.4,752.8,-2.13),frame(561.8,794.7,-.65)];
 const bars=[[795.8,402.1,.2],[462.4,579.3,.91],[544.4,482.4,.35],[587.3,637.6,3.04],[445.7,690.7,3.04]];
 const clearZones=[
  ...toiletsByLocation.map(([x,z,n,a])=>[frame(x,z,a),n*.565]),
  ...[...waterTaps,...showerBlocks,...aidStations].map(f=>[f,5]),
  ...bars.map(([x,z,a])=>[frame(x,z,a),5])
 ];
 category='Палаточные городки';filter='camping';
 const blocks=[
 [322,196,759,40,798,417,537,502,504,511,445,565,389,559,359,523],
 [776,43,990,-24,924,350,904,375,817,400],
 [451,593,511,533,653,485,803,435,850,414,837,511,745,520,614,530,605,639,431,622],
 [785,532,826,528,810,592,783,613,758,601,743,569],
 [395,721,564,804,508,820,477,850,435,873,405,884],
 [403,893,469,858,478,893,523,935,567,928,551,952,463,1007,448,981,409,967],
 [457,721,539,728,532,744,509,744],[548,735,570,736,567,762,551,753]
 ];
 function campTent(f,col){
  filter=inside(f.x,f.z,blocks[1])?'comfort':'camping';
  tent(f,col)
 }
 function village(p,density,ang,space=5.1){
  let center=frame(450,650,ang),xs=[],zs=[];
  for(let i=0;i<p.length;i+=2){xs.push((p[i]-center.x)*center.c-(p[i+1]-center.z)*center.s);zs.push((p[i+1]-center.z)*center.c+(p[i]-center.x)*center.s)}
  let x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  plan.rows(center,space,x0,x1,z0,z1,f=>inside(f.x,f.z,p),clearZones);
  for(let i=0,x=x0;x<=x1;i++,x+=space){
   if(i%4===0){
    if(!paint)continue;
    let seg=[];
    function aisle(){
     if(seg.length>2)road(seg,3.8,2);
     if(seg.length>28)life.aisles.push([seg.slice(4,6),seg.slice(-6,-4)]);
     seg=[]
    }
    for(let z=z0;z<z1;z+=3){
     const f=loc(center,x,z);if(inside(f.x,f.z,p))seg.push(f.x,f.z);else aisle()
    }
    aisle();continue
   }
   for(let z=z0+rr(0,3.8);z<z1;z+=space*.88){
    const f=loc(center,x+rr(-.91,.91),z+rr(-.7,.7),R()*6.28);
    if(!layout.accept(()=>inside(f.x,f.z,p))||R()>density)continue;
    if(!layout.accept(()=>!glades.some(([x,z])=>hypot(f.x-x,f.z-z)<9.7)&&
      !clearZones.some(([g,w])=>{let [l,b]=local(g,f);return Math.abs(l)<w+3.1&&b>-4.3&&b<7.25})&&
      !plan.occupied(f)))continue;
    f.y=height(f.x,f.z);
    campTent(f);
   }
  }
 }
 blocks.forEach((p,i)=>village(p,[.68,.74,.91,.77,.94,.86,.75,.84][i],[.10,.14,.08,.19,.16,.11,.08,.1][i],i===0?5.36:4.83));
 filter='camping';
 for(let f of [frame(744,325),frame(533,545),frame(456,307)]){
  selectable(f);
  put(cone,f,0,2.8,0,11,3.1,11,0x279e86);for(let i=0;i<7;i++){let b=at(f,0,0,i*PI*2/7);tube(b,0,.78,4.92,.1,1.65,.1,0xeeeecc)}shadow(f,11,11,3)
 }
 category='Палаточная гостиница';filter='comfort';
 const hotel=frame(659,781,.652);
 // Two blocks of nine rows, leaving a cross aisle and a gap for the service road.
 for(let i=-9;i<=9;i++)if(i!==0)for(let j=-4;j<=4;j++){
  const t=at(hotel,i*3.87+Math.sign(i)*1.8,j*3.85,j%2===0?PI:0);
  if(!([-7,-6,-2,-1,4,5].includes(i)&&[1,2].includes(Math.abs(j))))tent(t,pick(['#909688','#839394','#758482','#a9afaa']));
 }
 category='Ограждения';filter='';
 const tin=draw('Профлист',256,160,(g,w,h)=>{
  g.fillStyle='#f8fafc';g.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=16){g.fillStyle='#adb3bd';g.fillRect(i,0,3,h);g.fillStyle='#cdd1d3';g.fillRect(i+3,0,6,h);g.fillStyle='#59636c';for(let j of [16,140])g.fillRect(i,j,2,2)}
  let q=g.createLinearGradient(0,80,0,h);q.addColorStop(0,'#49312200');q.addColorStop(1,'#50371288');g.fillStyle=q;g.fillRect(0,0,w,h)
 });
 function fence(p,h=2,col=0xb6bdbb){
  along(p,3.1,(f,i,n,l)=>{f.objectId=++nextFence;block(f,l+.06,.13);box(f,0,h*.5-.12,0,l+.06,h+.35,.1,col,tin);box(f,l*.5,h*.5,0,.085,h+.3,.17,0x4c5556);
   box(f,0,h+.053,0,l+.04,.063,.146,0xcacccd);box(f,0,h*.47,-.082,l,.084,.08,0x566268)})
 }
 fence([362,642,348,534,310,185,968,-51,1014,-49,975,155,935,361,913,385,878,400,868,528,867,588,850,638,821,683,796,727,757,745,740,786,698,796,656,831,622,923,603,951,563,959,478,1112,419,1172,354,1226,310,815,367,820,356,719],2.1,0x9ba5a2);
 fence([768,30,804,390],1.95,0x525964);fence([813,403,833,400],2,0x464754);
 fence([651,746,701,741,707,771,668,798,632,827,609,817,622,786,637,766],1.1,0x637370);
 category='Сервис';filter='toilet';
 function toilets(f,n){
  life.wc.push({...f,n});block(f,1.13*n,1.4);
  for(let i=0;i<n;i++){
   const t=selectable(at(f,(i-(n-1)/2)*1.13,0));box(t,0,1.07,0,1.12,2.31,1.35,0x412828);
   box(t,0,1.09,.685,1.04,2.14,.06,0x653937);box(t,0,2.3,0,1.2,.15,1.55,0xd1d2c3);
   sign(t,0,1.84,.725,.34,.16,'WC','#34232a','#f7eee3');box(t,.36,1.08,.76,.13,.057,.085,0xc2bdb6);
   for(let y of [.48,1.74])box(t,-.46,y,.727,.14,.05,.024,0x99978c);
   shadow(t,1.39,1.65,2.25)
  }
  sign(selectable(f,'Указатель WC'),0,2.65,.48,2.86,.56,'ТУАЛЕТ','#fff','#174780')
 }
 for(const [x,z,n,a] of toiletsByLocation)toilets(frame(x,z,a),n);
 function cabin(t,w,d,title,bg='#284885',col=0xf6f5eb){
  selectable(t,title.trim());
  block(t,w,d);box(t,0,1.23,0,w,2.57,d,col);box(t,0,2.58,0,w+.3,.19,d+.31,0xd6d8d1);
  box(t,-w*.31,1.06,d/2+.03,w*.19,2.13,.09,0x65727a);box(t,w*.17,1.29,d/2+.03,w*.53,.86,.09,0x374656);
  sign(t,0,2.34,d/2+.226,Math.min(w*.89,Math.max(2.66,title.length*.71)),.71,title,'#fff',bg);shadow(t,w*1.27,d*1.36,2.8)
 }
 filter='water';
 for(let f of waterTaps){
  selectable(f,'Питьевая вода');
  life.water.push(f);block(f,7.2,1.23);
  box(f,0,1.17,-.55,7.2,2.46,.11,0xdfebf5,tin);sign(f,0,2.2,-.44,6.88,.75,'ВОДА БЕСПЛАТНО','#fff','#1f6bca');
  box(f,0,.77,.17,7,.35,.72,0xabb9c5);box(f,0,.958,.17,6.91,.042,.62,0x627e93);
  tube(f,0,1.32,-.32,.08,6.94,.08,0x425684,matPlain,0,0,PI/2);
  for(let j=-4;j<=4;j++){let l=j*.76;box(f,l,1.32,-.067,.058,.068,.51,0xefefed);box(f,l,1.41,.03,.13,.054,.08,0x166dd8);tube(f,l,1.265,.17,.073,.15,.073,0xcfd2da);if(j%2===0)tube(f,l,1.089,.17,.019,.24,.019,0x92e4ff,lit)}
  for(let x of [-3.35,3.35])box(f,x,.43,0,.12,.87,.7,0x586776)
 }
 filter='shower';
 for(let f of showerBlocks){
  life.showers.push(f);cabin(f,9,3,'ДУШ','#164c75',0x667882);
  for(let i=-3;i<=3;i++){box(f,i*1.26,.98,1.59,1.21,2.04,.08,i%2?0x5b86a3:0x446586,tin);tube(f,i*1.26+.5,1.17,1.67,.05,.3,.05,0xcbd6e0)}
 }
 filter='medical';
 for(const f of aidStations)cabin(f,5.5,3,'✚   ПОМОЩЬ','#b0252e');
 for(const p of bars)stall(frame(...p),8,4);
 filter='info'; // Административный лагерь
 for(let i=0;i<8;i++){let t=frame(718+(i%3)*6.3-i*.52,753+Math.floor(i/3)*8,-.4);marquee(t,5,5,2.4,0xe9eff0,true)}
 filter='';
 function pavilion(t,w=11,d=12){
  selectable(t,'Павильон','building');
  for(let i=-6;i<=6;i++){
   let a=i*PI/14;box(t,w*.5*sin(a),1.2+w*.39*cos(a),0,w*.133,.21,d,0xf6f7ed,matPlain,0,0,-a);
   for(let s of [-1,1])box(t,w*.5*sin(a),1.2+w*.39*cos(a),s*d*.49,w*.134,.32,.2,0xa8b5b8,matPlain,0,0,-a)
  }
  for(let s of [-1,1])box(t,s*w*.493,1,0,.19,2.31,d,0xf6f7ed);
  box(t,0,1,-1,w*.92,2.1,.3,0x223140);sign(t,0,2.4,d*.497,w*.72,1.06,'УЛЕТАЙ','#ffe332','#222333');shadow(t,w*1.3,d,4)
 }
 pavilion(frame(605,831,-1.8));pavilion(frame(641,751,-2.68),10,10);
 // Ряды шатров по обеим сторонам площади
 category='Торговые ряды';
 function stall(f,w,d,merch=false){
  // Plain fabric roof, rear wall and counter. Names belong to the interactive POIs.
  filter=merch?'building':'foodcourt';
  marquee(f,w,d,2.38,0xf7f3e3);
  box(f,0,1.1,-d*.46,w-.05,2.38,.16,0x363c41);
  box(f,0,2.13,d*.49,w,.42,.12,merch?0x456d88:0xe5ac44);
  box(f,0,.51,d*.33,w-.3,1,.72,0x996747);
  box(f,0,1.05,d*.33,w-.21,.1,.83,0xe1c199);
  block(loc(f,0,-d*.46),w-.05,.16);
  block(loc(f,0,d*.33),w-.3,.83);
  life.vendors.push(f)
 }
 function market(x,z,X,Z,rev=false,merch=[]){
  line(x,z,X,Z,4.38,(f,i,n,step)=>{
   if(i%13===11)return;
   if(rev)f=at(f,0,0,PI);
   stall(f,step-.04,4.69,merch.includes(i))
  })
 }
 // Only the western and eastern merch kiosks and the first southern
 // kiosks are marked as buildings. The rest belong to the trade zones.
 market(428,645,631,668,false,[3,4,28,29]);market(422,681,597,701,true);market(636,701,675,705,true);
 market(627,663,640,558);market(639,558,746,540);
 market(578,786,606,741,false,[0,1]);
 for(let i=0;i<3;i++)stall(frame(602+i*10.15,704+i*1.15,3.03),10,5);
 filter='foodcourt';
 for(let i=0;i<46;i++){
  const t=frame(451+i*4.1,666+i*.48+rr(-2.2,2.2),-.115);
  if(i%5===0)continue;
  selectable(t,'Стол');box(t,0,.84,0,2.1,.13,.8,0xcea979);
  for(let v of [-1,1]){box(t,v*.7,.42,0,.11,.83,.68,0x584437);box(t,0,.44,v*.79,1.98,.14,.34,0xbc8d52);for(let u of [-1,1])box(t,u*.7,.2,v*.79,.09,.43,.3,0x594634)}
  block(t,2.11,1.93);shadow(t,2.6,2,.8)
 }
 for(let i=0;i<8;i++){
  const t=selectable(frame(649+i*3.5,561-i*.64),'Зонт со столиком');
  tube(t,0,1.29,0,.09,2.65,.09,0xb8a886);put(cone,t,0,2.62,0,3.2,.8,3.2,0xf8f2d9);tube(t,0,.8,0,1.28,.13,1.28,0xeee9e1);shadow(t,3.1,3.1,3)
 }
 filter='custom';
 const kids=selectable(frame(641.1,742,-.1),'Детская площадка','custom',++nextProp);
 for(let j of [-1,1]){
  box(kids,j*8,.6,0,.4,1.4,10,j===1?0xff932d:0xc2ec43);
  box(kids,0,.52,j*5,16,1.2,.4,0xe26465)
 }
 for(let i=0;i<4;i++){
  const p=selectable(at(kids,i*3.7-5.55,i%2?1.7:-1.7));
  tube(p,0,.62,0,3.6,1.24,3.6,pick([0x2d98c0,0xb473be,0x3e65a5]));
  tube(p,0,1.26,0,3.1,.06,3.1,0x363949)
 }
 category='Вход';filter='entrance';
 const gate=selectable(frame(362,674,-1.685),'Главный вход');
 box(gate,0,4,0,48,.46,9.5,0x366595);shadow(gate,57,14,4);
 for(let i=-23;i<=23;i+=2.3){
  for(let j of [-1,1])box(gate,i,1.96,j*4,.14,4.2,.15,0x4c5558);
  block(at(gate,i,.9),.09,9);box(gate,i,.52,.9,.09,1.12,9,0xabb8bd)
 }
 for(let s of [-1,1]){
  let f=loc(gate,0,0,s===1?0:PI);
  box(f,0,4.03,4.63,48,1.87,.28,0x172b3b);sign(f,0,4.13,4.8,11,1.73,'YЛЕТАЙ','#ffe226','#152736',0,true);
  for(let i of [-1,1])sign(f,i*14,4,4.79,12,.87,i===1?'ОБМЕН БИЛЕТОВ НА БРАСЛЕТЫ':'ЛАГУНОВО','#e8f4e3','#152736')
 }
 for(let j of [-1,1]){
  const f=selectable(at(gate,j*9.15,8.4),'Информация');
  box(f,0,1.24,0,.065,2.51,.075,0x405169);
  sign(f,0,2.52,0,3.17,.54,'ВОЛОНТЁРЫ','#1b2428','#ffe027');
  sign(f,0,2.04,0,2.35,.4,'ИНФОРМАЦИЯ','#fff','#174585')
 }
 filter='entrance';
 sign(selectable(loc(gate,0,0),'Указатель охраны'),0,2.66,4.84,2.25,.47,'ОХРАНА','#fff','#1b273d');
 for(let n=-4;n<=4;n++){
  sign(gate,n*4.6,3.39,4.88,2.15,.54,n>2?'ВЫХОД':'ВХОД  '+(n+5),'#161c24','#ffe02a')
 }
 filter='info';
 cabin(frame(359.6,700,-1.68),6,4,'КАССА','#1a2636',0x316597);
 filter='';
 fence([358,645,350,597],2.1,0x405e8a);fence([361,716,370,808],2.2,0x375981);
 function tower(f,h,w=1.5){
  for(let i of [-1,1])for(let j of [-1,1])box(f,i*w/2,h/2,j*w/2,.095,h,.095,0x667382);
  const n=Math.ceil(h/(1.45*w));
  for(let k=0;k<n;k++)for(let j of [-1,1]){
   let a=(k%2?1:-1)*w/2;rod(f,[-a,k*h/n,j*w/2],[a,(k+1)*h/n,j*w/2],.067,0x778490);
   rod(f,[j*w/2,k*h/n,-a],[j*w/2,(k+1)*h/n,a],.072,0x687685);
   box(f,0,(k+1)*h/n,j*w/2,w,.065,.09,0x7d8590)
  }
 }
 for(let p of [[348,643],[354,640],[369,713]]){
  let t=selectable(frame(...p),'Вышка','building',++nextProp);tower(t,18);for(let j of [-1,1])box(t,j,17,0,.4,3.8,.6,0xe1e0cf)
 }
 const logo=selectable(frame(410,653,1.24),'Буквы «Улетай»','custom');
 function letters(f){
  block(f,16,.91);
  const wood=draw('Окрашенные доски',128,384,(g,w,h)=>{
   g.fillStyle='#ffbe0c';g.fillRect(0,0,w,h);
   for(let j=0;j<w;j+=32){g.fillStyle='#b57305';g.fillRect(j,0,1.8,h);g.fillStyle='#ffdc54';g.fillRect(j+2,0,1.2,h);
    for(let i=0;i<15;i++){g.fillStyle='#ac4f0e2a';g.fillRect(j+4+i*11%26,(i*117)%h,.85,120)}
    for(let y of [10,h-10]){g.fillStyle='#794728';g.fillRect(j+14,y,3,3)}
   }
  });
  const lines=[
  [[0,1,.5,.5],[1,1,.5,.5],[.5,.5,.5,0]],[[.05,0,.26,1],[.26,1,1,1],[1,1,1,0]],
  [[0,0,0,1],[0,1,1,1],[0,.5,.82,.5],[0,0,1,0]],[[0,1,1,1],[.5,1,.5,0]],
  [[0,0,.48,1],[.48,1,1,0],[.19,.4,.8,.4]],[[0,0,0,1],[0,0,1,1],[1,1,1,0],[.22,1.23,.76,1.23]]
  ];
  lines.forEach((v,i)=>{for(const [x,y,X,Y] of v){let dx=(X-x)*1.84,dy=(Y-y)*2.65;
   box(f,(i-2.5)*2.69+(x+X-1)*.92,.17+(y+Y)*1.325,0,.685,hypot(dx,dy)+.33,.79,0xffffff,wood,0,0,-atan(dx,dy))}
   box(f,(i-2.5)*2.69,.13,0,2.26,.24,1.42,0x785034);rod(f,[(i-2.5)*2.69,1.68,-.36],[(i-2.5)*2.69,.14,-1.47],.09,0x684d39)
  });shadow(f,16,2,2.8)
 }
 letters(logo);
 const post=selectable(frame(405,663),'Указатель','custom');tube(post,0,2.49,0,.16,5.1,.16,0x776044);
 for(let j=0;j<7;j++)box(post,0,4.96-.32*j,0,2.4,.28,.13,pick(cloth),matPlain,j*.91);
 function pattern(ren){
  return draw('panel'+ren,192,512,(g,w,h)=>{
   g.fillStyle='#1f2029';g.fillRect(0,0,w,h);for(let i=-1;i<13;i++)for(let j=0;j<3;j++){
    let x=j*70+(i%2)*30,y=i*43;type(g,ren?'➜':'Y',x,y,23,19,ren?'#bb5638':'#766d3e','Arial Black')
   }
  })
 }
 function led(index,side){
  return draw('led'+index+side,side?256:768,512,(g,w,h)=>{
   let grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#061124');grad.addColorStop(.52,stages[index].color);grad.addColorStop(1,'#130d28');g.fillStyle=grad;g.fillRect(0,0,w,h);
   for(let j=0;j<14;j++){g.save();g.translate(w*.5,h*.46);g.rotate(.15+j*.45);g.fillStyle=j%3===0?'#62ffff99':'#f8eaff50';g.beginPath();g.moveTo(0,60);g.lineTo(-40,510);g.lineTo(120,500);g.fill();g.restore()}
   for(let i=0;i<4;i++){g.beginPath();g.arc(w*.5,h*.46,85+i*16,0,2*PI);g.strokeStyle='#e3faff9f';g.lineWidth=3;g.stroke()}
   if(!side){g.fillStyle='#111126b5';g.fillRect(0,155,w,174);type(g,'YЛЕТАЙ',w/2,237,550,120,'#fff9da','Arial Black');type(g,'Л А Г У Н О В О    /    2 0 2 6',w/2,361,413,31,'#fff')}
   else{type(g,'УЛЕТАЙ',128,231,229,60,'#fff','Arial Black');type(g,'LIVE',128,298,123,44,'#ffdf2a')}
   for(let y=1;y<h;y+=5){g.fillStyle='#12122b44';g.fillRect(0,y,w,1.6)}
  },true)
 }
 const westPrint=draw('Брызги охры',1536,200,(g,w,h)=>{
   g.fillStyle='#242732';g.fillRect(0,0,w,h);
   for(let j of [-1,1])for(let i=0;i<750;i++){
    const u=((i*637)%791)/791,y=100+65*sin(i*62)+23*sin(i*125)+28*cos(u*16),x=w/2+j*(w/2-u*u*320);
    g.fillStyle=i%3?'#af88395a':'#f9cd4fb2';g.save();g.translate(x,y);g.rotate(-j*.6);g.fillRect(0,0,1+16*(i%9===1),1+i%4);g.restore()
   }
   type(g,'YЛЕТАЙ',w/2,h*.54,252,95,'#ffd12d','Arial Black')
 },true);
 function stage(s,index){
  category=s.name;const f=selectable(frame(s.x,s.z,s.a),s.name,'stage'),{w,h,d,wing:r}=s,ren=index===0,west=index===2,sw=w/2+3.45;
  let pat=pattern(ren),base=0x1b1e28,wh=west?h*.723:h;
  block(at(f,0,-d*.47),w+2*r+6,d+7);shadow(at(f,0,-d*.35),w+2*r+15,d*1.65,h,.52);
  box(f,0,.95,-d/2,w+3,2.29,d,base);box(f,0,2.14,-d*.5,w+2,.16,d,0x454451);
  box(f,0,h*.5,-d,w+1,h,.45,base);
  if(!west)box(f,0,h-.84,-d/2-.23,w+5,.41,d+.45,0x272d38);
  put(roof,f,0,h-(west?.96:.65),-d/2-.23,w+4.9,west?2.45:1.96,d+.45,west?0x545860:0x9ca5b0);
  if(west){
   box(f,0,h-.86,0,w+3.1,2.15,.59,0x242732);put(sheet,f,0,h-.86,.32,w+3.1,2.15,1,0xffffff,westPrint);
   for(let b=0;b>=-d;b-=2.9)for(let j of [-1,1]){
    for(let n of [0,.38])rod(f,[0,h+1.29-n,b],[j*(w/2+2),h-1.11-n,b],.087,0xaab4be);
    for(let k=0;k<8;k++)rod(f,[j*k*1.16,h+1.29-k*.3-(k%2)*.38,b],[j*(k+1)*1.16,h+.99-k*.3-((k+1)%2)*.38,b],.047,0xb7bdc3)
   }
  }else{box(f,0,h-1,0,w+5,2.6,.59,0x1a1e2b);sign(f,0,h-.98,.31,w*.402,2.47,'YЛЕТАЙ','#ffde0b','#1a1e2b',0,true)}
  box(f,0,1.05,.075,w+1,1.89,.1,index===1?0x1a3378:0xffffff,index===1?matPlain:pat);
  for(let j of [-1,1]){
   for(let k=0;k<6;k++){
    box(f,j*(w*.5-1.42),2.75+k*.46,-d*.52,2.38,.42,1.12,0x151827);
    box(f,j*(w*.5-1.42),2.78+k*.46,-d*.52+.566,1.28,.071,.04,0xb6b8bf)
   }
   for(let k=0;k<11;k++)put(ball,f,j*(w*.5-.82),3+k*.64,-d*.72,.16,.17,.18,0xfac887,lit)
  }
  for(let x=-2;x<=2;x+=2){
    tube(f,x*.68,3.39,-d*.64+.98,.99,.76,.98,0x5c3046,matPlain,0,PI/2);
    tube(f,x*.68,3.39,-d*.64+1.38,.92,.035,.92,0x23252e,matPlain,0,PI/2)
  }
  put(sheet,f,0,h*.54,-d+.34,west?w*.656:w*.91,west?h*.388:h*.566,1,0xffffff,led(index,false));
  for(let j of [-1,1]){
   // The right wing has an open passage behind the LED wall.
   const wallX=j*(w*.5+(west?.55:.32));
   const sections=j<0?[[-d,0]]:[[-d,sideDoor-1.42],[sideDoor+1.42,0]];
   for(let [lo,hi] of sections){
    block(at(f,j*(w*.5+2+r*.5),(lo+hi)/2),r+4,hi-lo);
    box(f,wallX,h*.46,(lo+hi)/2,west?.24:.48,h*.91,hi-lo,base)
   }
   if(j===1){
    const lintel=deck+3.12;
    box(f,wallX,(h*.915+lintel)/2,sideDoor,west?.24:.48,h*.915-lintel,2.84,base)
   }
   if(west){

    box(f,j*(w*.5+.68),h*.46,0,1.44,h*.91,.42,0x262732);
    box(f,j*(w*.5+2.35),h*.46,-.52,1.98,h*.91,.56,0x0d1117);
    for(let y=.12;y<h;y+=1.84)box(f,j*(w*.5+2.4),y,.17,2.08,.067,.067,0x7f858d);
    tower(loc(f,j*(w*.5-.48),j>0?-2.45:-3.7),h-1.2,.62);
    tower(loc(f,j*(w*.5-.48),-9.62),h-1.2,.62)
   }else{

    box(f,j*(w*.5+.95),h*.46,0,2.15,h*.91,.5,0xffffff,pat)
   }
   if(index===1)sign(f,j*(w*.5+.89),h*.72,.31,1.55,3.2,'Y','#ffd233','#161e29');
   tower(loc(f,j*(sw-.5),-.7),h,1.5);tower(loc(f,j*(sw+r+.16),-1.42),wh,1.11);
   const v=j*(sw+r*.5+.07);
   box(f,v,wh/2,-1.8,r+.15,wh,1.63,base);box(f,v,wh-.91,-.9,r+.2,1.9,.27,0x27252e);
   sign(f,v,wh-.87,-.74,r*.9,ren?1.52:1.04,ren?'РЕН  ТВ  ➜':west?'YЛЕТАЙ':'YЛЕТАЙ   YЛЕТАЙ   YЛЕТАЙ',ren?'#ff8149':'#ffe05c','#27252e',0,true);
   put(sheet,f,v,wh*.492,-.79,r-.24,wh*.62,1,0xffffff,led(index,true));
   for(let i=0;i<11;i++){
    let xl=j*(w*.5+(west?2.3:-.03)),yl=h-2.9-.5*i;box(f,xl,yl,west?.05:.8,1.12,.47,.86,0x101017,matPlain,0,-.025*i);
    box(f,xl,yl,west?.491:1.241,.83,.33,.041,0x1e222b,matPlain,0,-.025*i)
   }
   for(let k=0;k<4;k++)tower(loc(f,j*(sw+r*.72),j>0&&k===1?-6.65:-2-3.56*k),wh,1.2);
   for(let i=0;i<3;i++)box(f,j*(sw-.72),.78,1.26+i*.94,1.71,1.53,.81,0x161b23);

   for(let i=0;i<4;i++){let v=at(f,j*(sw+r+(j>0?7:4)+i*4.85),-6);marquee(v,4.8,5,2.58,0xf1f1ea,true)}
   for(let i=0;i<(west?2:5);i++){let v=at(f,j*(sw+r-1+i*4.9),-d-5.3);marquee(v,4.8,5,2.4,0xf1f1ea,true)}
   car(at(f,j*(sw+r+3),-13.2),true)
  }
  for(let k=0;k<4;k++){
   let b=-1.52-k*(d-3)/4;
   box(f,0,h-2.27,b,w,.21,.23,0x626671);
   for(let i=-5;i<=5;i++){
    let x=i*w*.083;box(f,x,h-2.53,b,.43,.45,.48,0x1c242c);put(ball,f,x,h-2.63,b+.26,.33,.31,.16,(i+k)%3===0?0xffebad:(k%2?0xa9dfff:s.color),lit)
   }
  }
  for(let j=-3;j<=3;j++)box(f,j*w*.132,2.45,-.76,1.1,.45,.63,0x141820,matPlain,0,.32);
  box(f,0,2.46,-d*.64,4.5,.61,3,0x262735);
  for(let j=-2;j<=2;j++){
   let v=j*.72;tube(f,v,3.21,-d*.63,.51,.85,.51,0x9b4432);
   if(j%2===0){tube(f,v,3.72,-d*.66,.04,1.7,.04,0xc6c7bc);tube(f,v,4.54,-d*.66,.74,.05,.74,0xffc674)}
   tube(f,j*w*.17,3.03,-2.16,.045,1.62,.045,0x23252d)
  }
  // A continuous crowd barrier and a lateral flight leading to a level catwalk.
  const extent=wingEnd(s),u=at(f,0,4.4);
  selectable(u,'Барьер · '+s.name,'fence',++nextProp);
  block(u,2*extent,.18);
  for(let y of [.22,1.18])box(u,0,y,0,2*extent,.075,.09,0xc0c7ca);
  for(let j=-extent;j<=extent;j+=.145)box(u,j,.68,0,.041,1.07,.043,0x9fa7ac);
  for(let j=-extent;j<=extent;j+=1.9)box(u,j,.056,.12,.19,.082,.86,0x92979d);
  sign(u,extent-1.65,.72,.074,2.56,.54,'ВХОД СБОКУ  →','#191b20','#ffda2d');
  const top=stairTop(s),flight=loc(f,top,sideDoor,PI/2),span=top-w*.5;
  box(flight,0,deck-.115,-span/2,2.54,.23,span,0x454451);
  for(let k=0;k<12;k++){
   let z=stairLen*(k+.5)/12,y=deck*(1-k/12);
   box(flight,0,y-.095,z,2.48,.174,stairLen/12,0x434955);
   box(flight,0,y-.025,z,2.55,.058,.448,0x939aa1);
   box(flight,0,y-.034,z+.224,2.53,.071,.056,0xffc124)
  }
  for(let j of [-1,1]){
   let x=j*railOffset;
   block(at(flight,x,(stairLen-span)*.5),.09,stairLen+span);
   rod(flight,[x,deck-.14,0],[x,.044,stairLen],.134,0x646976);
   for(let t of [0,.333,.666,1])box(flight,x,deck*(1-t)+.52,t*stairLen,.066,1.15,.065,0xb7bdbe);
   for(let t of [0,.5,1])box(flight,x,deck*.5,-t*span,.109,deck,.109,0x838991);
   for(let t of [.5,1])box(flight,x,deck+.52,-t*span,.071,1.1,.07,0xb7bdbe);
   for(let y of [.5,1.06]){
    rod(flight,[x,y+deck,0],[x,y,stairLen],.08,0xffc024);
    rod(flight,[x,y+deck,0],[x,y+deck,-span],.08,0xffc024)
   }
  }
  sign(flight,0,deck+3.44,-span+.756,2.54,.52,'НА СЦЕНУ','#191b20','#ffda2d');
  sign(flight,0,deck+3.44,-span+.026,2.54,.52,'ВЫХОД','#191b20','#ffda2d',PI);
  block(loc(f,0,-d*.64),4.45,3);
  for(let j of [-1,1])block(loc(f,j*(w*.5-1.42),-d*.52),2.42,1.18);



  const m=selectable(at(f,0,s.foh),'Пульт · '+s.name,'building');shadow(m,11,9,6,.47);
  box(m,0,2.33,0,west?6.5:8.2,5.4,6,west?0x282938:0xc2c5bd);box(m,0,4.56,-3.04,6.35,1.52,.11,0x202431);box(m,0,5.47,0,west?7:8.65,.34,6.62,0xf0f1eb);
  block(m,west?6.6:8.25,6);
  if(west){
   const wrap=draw('Чехол пульта',512,512,(g,w,h)=>{g.fillStyle='#1f2230';g.fillRect(0,0,w,h);for(let i=0;i<10;i++)for(let j=-1;j<6;j++)type(g,'YЛЕТАЙ',j*100+25+(i%2)*50,i*51+25,52,11,'#ccaf48','Arial Black')});
   box(m,0,2.47,.04,6.6,5.25,6.08,0xffffff,wrap);box(m,0,4.33,-3.055,6.34,1.21,.13,0x13161c);
   for(let j=-3;j<=3;j++)box(m,j,4.34,-3.18,.06,1.19,.068,0x474954);
   for(let j of [-1,1])for(let k of [-1,1]){
    let t=loc(m,0,0,k<0?PI/2:0);
    for(let y of [.22,1.19])box(t,0,y,4.2*j,8.4,.046,.06,0xcccac4);
    for(let a=-4.2;a<=4.2;a+=.17)box(t,a,.7,4.2*j,.036,1,.04,0xa9b4b8);
    block(loc(t,0,4.2*j),8.4,.07)
   }
  }
  if(ren)for(let j of [-1,1]){
   const k=selectable(at(f,j*31,40),'Вышка · '+s.name,'building');
   tower(k,8.72,2.3);box(k,0,4.25,0,2.65,8.72,2.65,0xffffff,pat);box(k,0,8.68,0,2.88,.18,2.91,0xeee9da);shadow(k,3,4,9)
  }
 }
 filter='stage';stages.forEach(stage);
 category='Вход и техника';filter='info';
 for(let g of [frame(370.9,613.1,.955),frame(771.9,700.2,-1.683),frame(613,832,-2.06)]){
  marquee(g,4.59,4.12,2.43,0xf5f2e8);anchors.get(g.objectId).name='Автограф-сессия';
  box(g,0,1.1,-2,4.48,2.45,.14,0x252731);box(g,0,.57,.91,4.21,1.14,.67,0x253040);
  sign(g,0,2.29,2.07,4.38,.49,'АВТОГРАФ-СЕССИЯ','#ffde28','#172234');block(at(g,0,.91),4.21,.67)
 }
 filter='';
 for(let i=0;i<19;i++){let f=frame(634+i*4.9,857-i*3.67,-.51);if(f.x<650)marquee(f,4.2,4.26,2.23,0xe5e7db,true)}
 filter='security';
 const fire=selectable(at(frame(382,600,.955),-21,8,.22));
 box(fire,0,1.24,0,2.62,2.47,7.9,0xc52c26);box(fire,0,2.11,2.68,2.66,.92,2.65,0x32424c);box(fire,0,2.67,0,2.65,.24,8,0xc63428);box(fire,0,1.71,-1.41,2.68,1.32,4.56,0xc7c8c0);
 for(let j of [-2.5,0,2.5])box(fire,0,.47,j,2.79,.93,.91,0x282831);
 car(frame(381,650,-.12),true,'#f3edc3');
 filter='';
 car(frame(778,620,.1),true);car(frame(784,611,.17),true);
 category='Палаточные городки';
 buildCamps(life.camps,campTent);
 stats.camps=life.camps.length;
 for(const b of batches.values()){
  let count=b.xyz.length/16,mesh=new T.InstancedMesh(b.geo,b.mat,count);mesh.name=b.category;mesh.instanceMatrix.array.set(b.xyz);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(b.col),3);
  // The viewer computes bounds for large groups after splitting them into sectors.
  if(paint)mesh.computeBoundingSphere();
  mesh.userData.part=b.category;mesh.userData.filter=b.filter;mesh.userData.objects=b.objects;
  scene.add(mesh)
 }

 const ground=new T.PlaneGeometry(span,span,240,240);ground.rotateX(-PI/2);ground.translate(500,0,625);
 let pos=ground.getAttribute('position');for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)));ground.computeVertexNormals();
 const mapSurface=paint?soil:makeCanvas(2048,2048);
 const atlas=new T.CanvasTexture(mapSurface);
 if(!paint)scene.userData.shadows={ground:soil,atlas,marks,dirty:true};
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
 let turf=new T.Mesh(ground,new T.MeshLambertMaterial({map:atlas}));
 if(!paint){
  // Fine grass and gravel at eye level, faded before the pattern can alias.
  turf.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float fade = 1.0-smoothstep(5.0,45.0,length(vViewPosition));
    vec2 k=floor(vMapUv*48000.0);vec3 p3=fract(vec3(k.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);
    diffuseColor.rgb *= 1.0+fade*.36*(fract((p3.x+p3.y)*p3.z)-.5);
   `)
  }
 }
 turf.userData.terrain=true;
 turf.name='Поле Лагуново';scene.add(turf);
 const horizon=new T.PlaneGeometry(5600,5600,84,84);horizon.rotateX(-PI/2);horizon.translate(500,0,625);
 let hp=horizon.getAttribute('position');
 for(let i=0;i<hp.count;i++){
  let x=hp.getX(i),z=hp.getZ(i),r=Math.max(Math.abs(x-500),Math.abs(z-625))-800;
  hp.setY(i,height(x,z)-1.4+Math.max(0,Math.min(1,r/530))*(9*sin(x*.016)+7*cos(z*.017)+15)-clamp(-r,0,30))
 }
 horizon.computeVertexNormals();let plain=new T.Mesh(horizon,new T.MeshLambertMaterial({color:0x89985d}));plain.name='Горизонт';scene.add(plain);
 return {scene,stats,atlas,marks,layout:layout.finish()}
}
