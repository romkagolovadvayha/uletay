import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [port, filename] = process.argv.slice(2);
assert(/^\d{1,5}$/.test(port));
const data = JSON.parse(await readFile(filename,'utf8'));
const base='http://127.0.0.1:'+port;
const frozen = await fetch(base+'/api/data',{headers:{'If-None-Match':'"'+data.revision+'"'}, signal:AbortSignal.timeout(10000)});
assert.equal(frozen.status,304,'Revalidation failed');
for(const route of ['/', '/headliners/'+data.festival.year,'/rules','/foodcourt','/map','/schedule','/sitemap.xml','/llms.txt','/ai-catalog.json']) {
  const response = await fetch(base+'/api/public-document',{headers:{'X-Uletay-Path':route},signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,200,route);
  assert.equal(response.headers.get('x-uletay-revision'),data.revision,route);
  const body = await response.text();
  assert(body.length>100,route);
  if(route==='/sitemap.xml') assert(body.includes('/headliners/'+data.festival.year+'</loc>'));
  if(route==='/rules') assert(body.includes('18+'));
  if(route==='/') assert(body.includes('name="uletay-revision"'));
}
console.log('Candidate API, conditional GET, pages, sitemap and discovery share the current catalog revision.');
