// Maintenance only. No canvas dependency is needed to build the application.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createCanvas } = require('@napi-rs/canvas');
const sharp = require('sharp');
const T = require('../../venue/three.min.js');
const source = path.resolve(__dirname, '../../venue');
const code = ['height.js', 'placements.js', 'camps.js', 'model.js']
  .map(file => fs.readFileSync(path.join(source,file),'utf8')).join('\n');
const make = Function(code+'\nreturn {buildMap};')();

// Project crowns onto each vehicle's local footprint. Using real mesh triangles
// catches rotated corners and trees across both road and parking boundaries.
function checkParking(meshes) {
  const parking=meshes.filter(m=>m.userData.filter==='parking');
  const cars=meshes.filter(m=>parking.includes(m) || m.userData.filter==='autocamp' &&
    (m.geometry.type==='BoxGeometry'||parking.some(p=>m.geometry===p.geometry)));
  const trees=meshes.filter(m=>m.name==='Лесополосы');
  assert.ok(parking.length && trees.length, 'Missing parking or tree geometry');
  const crowns=[];
  for(const mesh of trees){
    const geo=mesh.geometry;
    geo.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      const matrix=new T.Matrix4();
      mesh.getMatrixAt(i,matrix);
      crowns.push({matrix,geo,box:geo.boundingBox.clone().applyMatrix4(matrix)});
    }
  }
  const transform=new T.Matrix4(),matrix=new T.Matrix4(),inverse=new T.Matrix4();
  const tri=new T.Triangle(),bounds=new T.Box3();
  let checked=0;
  for(const car of cars){
    car.geometry.computeBoundingBox();
    const footprint=car.geometry.boundingBox.clone();
    footprint.min.y=-1000;footprint.max.y=1000;
    checked+=car.count;
    for(let i=0;i<car.count;i++){
      car.getMatrixAt(i,matrix);
      inverse.copy(matrix).invert();
      bounds.copy(footprint).applyMatrix4(matrix);
      for(const crown of crowns){
        if(!crown.box.intersectsBox(bounds))continue;
        const points=crown.geo.attributes.position,index=crown.geo.index;
        transform.multiplyMatrices(inverse,crown.matrix);
        for(let j=0;j<(index?.count??points.count);j+=3){
          tri.a.fromBufferAttribute(points,index?index.getX(j):j).applyMatrix4(transform);
          tri.b.fromBufferAttribute(points,index?index.getX(j+1):j+1).applyMatrix4(transform);
          tri.c.fromBufferAttribute(points,index?index.getX(j+2):j+2).applyMatrix4(transform);
          if(footprint.intersectsTriangle(tri)){
            assert.fail('Tree intersects '+car.name+' at '+matrix.elements[12]+', '+matrix.elements[14]);
          }
        }
      }
    }
  }
  console.log('Checked '+checked+' vehicle parts against '+crowns.length+' tree crowns.');
}

async function bake() {
  const canvas = createCanvas(4096,4096);
  const { scene,layout } = require('./terrain.cjs')(make,canvas,createCanvas,T);
  const saved = { ...layout, mask: Buffer.from(layout.mask).toString('base64') };
  const layoutText = JSON.stringify(saved)+'\n';
  const layoutPath = path.join(source,'layout.json');
  const game = make.buildMap(T,createCanvas,false,canvas,saved).scene;
  const meshes = scene.children.filter(o=>o.isInstancedMesh);
  const objects = game.children.filter(o=>o.isInstancedMesh);
  checkParking(objects);
  assert.equal(objects.length,meshes.length);
  meshes.forEach((m,i)=>{
    assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    const ids=m.userData.objects;
    assert.equal(ids.length,m.count);
    assert.ok(ids.every(id=>Number.isInteger(id)&&id>=0));
    assert.deepEqual(ids,objects[i].userData.objects,'Mismatched object IDs in '+m.name);
    assert.deepEqual(m.instanceMatrix.array, objects[i].instanceMatrix.array, 'Mismatched positions in '+m.name);
    assert.deepEqual(m.instanceColor.array, objects[i].instanceColor.array, 'Mismatched colours in '+m.name);
  });
  const base = await sharp(canvas.toBuffer('image/jpeg',94)).resize(2048,2048).webp({quality:78}).toBuffer();
  const ground = path.join(source,'ground.webp');
  if(process.argv.includes('--check')) {
    assert.ok(fs.readFileSync(ground).equals(base), 'Rebuild ground.webp');
    assert.equal(fs.readFileSync(layoutPath,'utf8').trim(),layoutText.trim(),'Rebuild layout.json');
  } else {
    if(!fs.existsSync(ground)||!fs.readFileSync(ground).equals(base))fs.writeFileSync(ground,base);
    fs.writeFileSync(layoutPath,layoutText);
    require('../prepare-venue.cjs').prepareVenue();
  }
  console.log('Matched '+meshes.length+' geometry batches between the terrain bake and the 3D viewer.');
}
bake().catch(error=>{console.error(error.message);process.exitCode=1;});
