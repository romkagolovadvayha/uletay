const glades=[[540,396,.32],[492,583,-.2],[855,246,.35],[479,766,.05],[451,921,-.38],[654,336,.2],[578,584,-.26],[420,409,.29],[680,492,.54],[491,982,-.51]];
function campRandom(seed){
 let x=seed>>>0;
 return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}
function planCamps(camps,layout){
 const rnd=campRandom(702899),grid=new Map(),cell=(x,z)=>Math.floor(x/20)+4096*Math.floor(z/20);
 function around(f,fn){
  const k=cell(f.x,f.z);
  for(let i=k-4096;i<=k+4096;i+=4096)for(let j=i-1;j<=i+1;j++){
   let list=grid.get(j);if(list&&list.some(fn))return true
  }
  return false
 }
 function add(f,large=false){
  f.large=large;
  f.seed=rnd()*4294967296>>>0;
  camps.push(f);
  if(layout.replay)return;
  const key=cell(f.x,f.z);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(f)
 }
 for(const v of glades)add(frame(...v),true);
 function rows(center,step,x0,x1,z0,z1,inside,clearZones){
  // Each gathering faces its nearest aisle. Leave the walking lane itself clear.
  for(let x=x0;x<x1;x+=4*step){
   let side=rnd()<.5?1:-1;
   for(let z=z0+3+rnd()*8;z<z1;z+=11.7+rnd()*7){
    side=-side;
    for(let s of [side,-side]){
     const f=at(center,x+s*(5.72+rnd()*.8),z,-s*PI/2+(rnd()-.5)*.4);
     if(!layout.accept(()=>{
      if(!inside(f)||!inside(at(f,0,-4))||!inside(at(f,0,3.8))||!inside(at(f,-4,0))||!inside(at(f,4,0)))return false;
      if(around(f,c=>hypot(f.x-c.x,f.z-c.z)<(c.large?16.5:12.3)))return false;
      if(clearZones.some(([g,w])=>{let [l,b]=local(g,f);return Math.abs(l)<w+6.6&&b>-7&&b<11}))return false;
      return ![[744,325],[533,545],[456,307],[557,491],[441,588],[743,565],[812,398],[553,757]].some(([u,v])=>hypot(f.x-u,f.z-v)<12);
     }))continue;
     add(f);break
    }
   }
  }
 }
 function occupied(f){
  return around(f,c=>{
   let [u,v]=local(c,f);return Math.abs(u)<5.35&&v> -5.3&&v<3.6
  })
 }
 return {rows,occupied}
}
function buildCamps(camps,tent){
 const colors=[0x235c59,0x79383a,0x233d68,0x645284,0x344c31,0xb56127,0x27758a,0x212232,0x7d344f,0x875521,0x255085,0x514039];
 for(const f of camps){
  const color=colors[f.seed%colors.length],accent=colors[(f.seed+5)%colors.length];
  for(const j of [-1,1]){
   tent(at(f,j*(f.large?5.5:3.64),-.6,-j*1.4),j>0?color:accent);
   if(f.large)tent(at(f,j*4,-5.43,-j*.55),color)
  }
  tent(at(f,0,f.large?-5:-3.18,.19),accent)
 }
}
