// The texture bake also records occupied cells and visits to valid parking
// rows. Replaying just the decisions preserves the seeded colours, rotations,
// exact coordinates and object IDs without shipping thousands of matrices.
function placements(baked){
 const mask=baked?atob(baked.mask):[],lots=baked?baked.lots:[];
 let index=0,lot=0;
 function accept(check){
  const byte=index>>3,bit=1<<(index++&7);
  if(baked)return (mask.charCodeAt(byte)&bit)!==0;
  const accepted=check();
  mask[byte]=(mask[byte]||0)|(accepted?bit:0);
  return accepted;
 }
 function parkingRows(rows,cols,inside){
  if(baked)return lots[lot++];
  // A concave polygon may have several separate spans in a row.
  const spans=[];
  for(let j=0;j<rows.length;j++){
   let first=-1;
   for(let i=0;i<=cols.length;i++){
    if(i<cols.length&&inside(cols[i],rows[j])){
     if(first<0)first=i;
    }else if(first>=0){
     spans.push([j,first,i]);
     first=-1;
    }
   }
  }
  lots.push(spans);
  return spans;
 }
 function finish(){
  if(!baked)return {mask,lots,count:index};
  if(index!==baked.count||lot!==lots.length)throw Error('Rebuild the venue layout and terrain together');
 }
 return {accept,parkingRows,finish,replay:!!baked};
}
