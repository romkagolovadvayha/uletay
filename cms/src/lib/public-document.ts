import type {AppData} from '@/types';
import {createHash} from 'node:crypto';
import {matchesIfNoneMatch} from './http-cache';

type DocumentSnapshot = { data: AppData; updatedAt: string };
type Render = (pathname: string) => string | null;
type Reader = {
  revision(): Promise<string>;
  snapshot(): Promise<DocumentSnapshot>;
  compile(snapshot: DocumentSnapshot): Promise<Render>;
};
const types: Record<string, string> = {
  '/sitemap.xml': 'application/xml', '/llms.txt': 'text/plain',
  '/festival-year.txt': 'text/plain', '/ai-guide.md': 'text/markdown',
  '/ai-catalog.json': 'application/ai-catalog+json',
  '/.well-known/ai-catalog.json': 'application/ai-catalog+json', '/webmcp.json': 'application/json',
};
type Edition = {revision: string; year: number; render: Render; pages: Map<string,{body:string;etag:string}>};

// Validate the edition on EVERY request, including requests from crawlers.
// Parallel cold requests share a snapshot. Never cache URLs outside the catalog.
export function createPublicDocumentService(reader: Reader) {
  let edition: Edition | undefined;
  let preparing: Promise<Edition> | undefined;
  async function prepare(): Promise<Edition> {
    const snapshot = await reader.snapshot();
    const revision = snapshot.data.revision;
    if (!revision || !/^[a-f0-9]{64}$/i.test(revision)) throw new Error('Missing public revision');
    const render = await reader.compile(snapshot);
    return {revision,year:snapshot.data.festival.year,render,pages:new Map()};
  }
  async function current() {
    for (let i=0;i<4;i++) {
      const revision = await reader.revision();
      if (edition?.revision === revision) return edition;
      preparing ??= prepare().then(result => (edition = result)).finally(() => {preparing = undefined;});
      await preparing;
      // A concurrent save may have committed while the renderer was built.
    }
    throw new Error('Catalog is changing, retry');
  }
  return async (raw: string, validator: string | null) => {
    const pathname = raw.split('?', 1)[0];
    const missing = () => new Response('Страница не найдена', {status:404, headers:{
      'Cache-Control':'no-store', 'X-Robots-Tag':'noindex', 'Content-Type':'text/plain; charset=utf-8',
    }});
    if (!pathname.startsWith('/') || pathname.length>2048 || pathname.includes('//') || /[%](?![0-9a-fA-F]{2})/.test(pathname)) return missing();
    const active = await current();
    const headers = new Headers({'Cache-Control':'no-cache, must-revalidate', 'X-Uletay-Revision':active.revision});
    if (pathname==='/headliners' || pathname==='/headliners/') {
      const query = raw.slice(pathname.length);
      if (/[\r\n]/.test(query)) return missing();
      headers.set('Location','/headliners/'+active.year+query);
      return new Response(null,{status:301,headers});
    }
    let page = active.pages.get(pathname);
    const mime = types[pathname] || 'text/html';
    if (!page) {
      let body: string | null;
      try { body=active.render(pathname); }
      catch (error) { if (error instanceof URIError) return missing(); throw error; }
      // A legacy event ID lost its trailing space and slash in some inbound links.
      if (body == null && /^\/schedule\/live\/[^/]+$/.test(pathname) && active.render(pathname+'%20~2F')) {
        headers.set('Location',pathname+'%20~2F'+raw.slice(pathname.length));
        return new Response(null,{status:301,headers});
      }
      if (body == null) return missing();
      if (mime==='text/html' && !body.includes('name="uletay-revision"')) {
        body=body.replace('</head>', '<meta name="uletay-revision" content="'+active.revision+'"></head>');
      }
      const etag = 'W/"'+createHash('sha256').update(body).digest('hex')+'"';
      page = {body,etag};
      if (active.pages.size>=32) active.pages.delete(active.pages.keys().next().value!);
      active.pages.set(pathname,page);
    }
    if (pathname==='/') headers.set('Link','</hero-video-poster.webp>; rel=preload; as=image; fetchpriority=high');
    headers.set('Content-Type',mime+'; charset=utf-8');
    headers.set('ETag',page.etag);
    if (matchesIfNoneMatch(validator,page.etag)) return new Response(null,{status:304,headers});
    return new Response(page.body,{headers});
  };
}
