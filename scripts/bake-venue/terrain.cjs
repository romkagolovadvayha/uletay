// Offline terrain and GLB export. Mesh instancing preserves thousands of tents and trees.
module.exports=function bake(make,c,createCanvas,T){
const {scene,stats,layout}=make.buildMap(T,createCanvas,true,c);console.log(stats,scene.children.length);
let g=c.getContext('2d'),img=g.getImageData(0,0,4096,4096),v=img.data;
let seed=6605;const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
let buf=new Float32Array(4096*4096);
for(const [size,k] of [[256,20],[96,13],[32,13],[16,8],[6,10],[2,11]]){
 let m=Math.ceil(4096/size)+2,field=Float32Array.from({length:m*m},()=>k*noise());
 for(let y=0;y<4096;y++){
  let b=(y/size|0)*m,u=(y%size)/size;
  for(let x=0;x<4096;x++){
   let t=x%size/size,j=b+(x/size|0);
   buf[y*4096+x]+=((1-t)*field[j]+t*field[j+1])*(1-u)+((1-t)*field[j+m]+t*field[j+m+1])*u
  }
 }
}
for(let i=0;i<buf.length;i++){let k=buf[i]+noise()*17,j=4*i;v[j]+=k;v[j+1]+=k*.91;v[j+2]+=k*.76}
g.resetTransform();g.putImageData(img,0,0);return {scene, stats, layout};
}
