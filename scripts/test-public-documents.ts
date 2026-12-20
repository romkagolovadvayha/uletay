import assert from 'node:assert/strict';
import { createPublicDocumentService } from '../cms/src/lib/public-document';
import { createDocumentRenderer } from './document-renderer';
import { readFileSync } from 'node:fs';

async function main() {
  const initial = JSON.parse(readFileSync('cms/seed/content.json','utf8'));
  const shell='<!DOCTYPE html><html><head><title>Улетай</title></head><body><div id="root"></div></body></html>';
  let data={...initial,revision:'a'.repeat(64)};
  let count=0;
  const serve=createPublicDocumentService({
    revision:async()=>data.revision,
    snapshot:async()=>({data:structuredClone(data),updatedAt:'2026-12-20T00:00:00Z'}),
    async compile({data:snapshot}) {
      count++;
      return createDocumentRenderer(snapshot as never,shell);
    },
  });
  const paths=['/','/map','/foodcourt','/rules','/schedule','/help','/chat','/privacy','/llms.txt','/ai-guide.md','/sitemap.xml','/ai-catalog.json','/.well-known/ai-catalog.json','/webmcp.json','/headliners/'+data.festival.year];
  const first=await Promise.all(paths.map(p=>serve(p,null)));
  for (const [i,res] of first.entries()) { assert.equal(res.status,200,paths[i]);assert.equal(res.headers.get('x-uletay-revision'),data.revision); }
  assert.equal(count,1);
  const previousTag=first[0].headers.get('etag');
  assert.equal((await serve('/?q=hello',previousTag)).status,304);
  const added={...data.headliners[0],name:'Контрольная группа',id:'qa-fresh-artist',years:[data.festival.year]};
  assert.equal((await serve('/headliners/'+added.id,null)).status,404);
  data={...data,revision:'b'.repeat(64),headliners:[...data.headliners,added]};
  for(const p of paths) {
    const res=await serve(p,previousTag);
    assert.equal(res.status,200,p);
    assert.equal(res.headers.get('x-uletay-revision'),data.revision);
    if(p==='/sitemap.xml'||p.startsWith('/headliners/')) assert((await res.text()).includes(added.id),p);
  }
  assert.equal(count,2);
  const detail=await serve('/headliners/'+added.id+'?utm_source=search',null);
  assert.equal(detail.status,200);
  assert((await detail.text()).includes(added.name));
  data={...initial,revision:'c'.repeat(64)};
  assert.equal((await serve('/headliners/'+added.id,null)).status,404);
  assert(!(await (await serve('/sitemap.xml',null)).text()).includes(added.id));
  assert.equal((await serve('/headliners?utm=1',null)).headers.get('location'),'/headliners/'+data.festival.year+'?utm=1');
  console.log('Live documents: catalog updates, removal, conditional requests, parallel cold load and discovery passed.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
