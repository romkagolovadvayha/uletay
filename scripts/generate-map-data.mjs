import fs from 'node:fs/promises';
import { supplementFestivalMap } from './festival-map-plan.mjs';

const file='cms/seed/content.json';
const data=supplementFestivalMap(JSON.parse(await fs.readFile(file,'utf8')));
data.mapDataVersion='2026-plan-v4-3d-visitor-map';
// Same geometry for a cold native launch without a network connection. CMS
// responses still replace these collections, including deliberately empty ones.
const snapshot=Object.fromEntries(['festivalMap','mapZones','mapPaths','mapPois'].map(key=>[key,data[key]]));
const compact=JSON.stringify(snapshot,(key,value)=>key.startsWith('schematic')?undefined:value);
// The static preview has its own artist and festival catalog. Synchronize only
// the map and never silently lift a published access restriction.
const previewFile='public/api/data';
const preview=JSON.parse(await fs.readFile(previewFile,'utf8'));
const restricted=new Set(snapshot.mapZones.features.filter(zone=>zone.properties.accessRestricted).map(zone=>zone.properties.id));
for (const {properties} of preview.mapZones?.features ?? []) {
  if (properties.accessRestricted && !restricted.has(properties.id)) {
    throw new Error(`Map generation would remove preview access restriction for ${properties.id}`);
  }
}
await fs.writeFile(file,JSON.stringify(data,null,2)+'\n');
await fs.writeFile('src/data/festivalMapSnapshot.json',compact+'\n');
await fs.writeFile(previewFile,JSON.stringify({...preview,...snapshot,mapDataVersion:data.mapDataVersion})+'\n');
console.log(`Generated ${data.mapDataVersion}: ${data.mapZones.features.length} zones, ${data.mapPaths.features.length} paths, ${data.mapPois.features.length} entrances/info markers.`);
