import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {getAppDataRevision,getClientAppSnapshot} from '@/lib/app-data';
import {createPublicDocumentService} from '@/lib/public-document';

export const dynamic = 'force-dynamic';
const serve = createPublicDocumentService({
  revision: getAppDataRevision,
  snapshot: getClientAppSnapshot,
  async compile({data,updatedAt}) {
    const directory = process.env.PUBLIC_DOCUMENT_DIR;
    if (!directory || !path.isAbsolute(directory)) throw new Error('Missing document renderer');
    const url = pathToFileURL(path.join(directory, 'document-renderer.mjs')).href;
    const {createDocumentRenderer} = await import(/* webpackIgnore: true */ url);
    const template = await readFile(path.join(directory,'template.html'),'utf8');
    return createDocumentRenderer(data,template,updatedAt);
  },
});

export async function GET(request: Request) {
  const route=request.headers.get('x-uletay-path');
  if (!route) return new Response(null,{status:404});
  try { return await serve(route,request.headers.get('if-none-match')); }
  catch (e) {
    console.error('Document rendering failed',e instanceof Error ? e.name : 'Error');
    return new Response('Временно недоступно. Повторите запрос через несколько секунд.', {
      status:503, headers:{'Cache-Control':'no-store','Retry-After':'5','Content-Type':'text/plain; charset=utf-8'},
    });
  }
}
