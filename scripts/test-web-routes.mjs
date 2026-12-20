import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection, createServer } from 'node:net';
import {createServer as createHTTP} from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkWebRoutes } from '../deploy/check-web-routes.mjs';

const nginx = process.env.NGINX_BIN ?? 'nginx';
const temporary = await mkdtemp(path.join(tmpdir(), 'uletay-web-routes-'));
const nginxPath = (value) => value.replaceAll('\\', '/');
let processHandle;
let publicProxy;
let documents;
const proxySockets = new Set();
try {
  // A root-started nginx drops worker privileges on Linux.
  await chmod(temporary, 0o755);
  const listener = createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  // Reproduce the production TLS proxy: nginx's listening port differs from
  // the browser's public port, while the original HTTP Host is preserved.
  publicProxy = createServer((downstream) => {
    const upstream = createConnection({ host: '127.0.0.1', port });
    for (const socket of [downstream, upstream]) {
      proxySockets.add(socket);
      socket.on('close', () => proxySockets.delete(socket));
    }
    downstream.on('error', () => upstream.destroy());
    upstream.on('error', () => downstream.destroy());
    downstream.pipe(upstream).pipe(downstream);
  });
  await new Promise((resolve) => publicProxy.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${publicProxy.address().port}`;
  const document = (title) => `<html><head><title>${title}</title></head><body><div id="root">${title}</div></body></html>`;
  async function file(relative, content) {
    const target = path.join(temporary, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  const encodedArtist = '/headliners/hl-%D0%B0%D1%80%D0%B8%D1%8F';
  await file('dist/index.html', document('App shell'));
  await file('dist/404.html', document('Not found'));
  await file('dist/privacy/index.html', document('Политика конфиденциальности. Удаление данных УЛЕТАЙ'));
  await file('dist/headliners/index.html', document('Artists'));
  await file('dist/headliners/2027/index.html', document('Artists 2027'));
  await file('dist/headliners/2026/index.html', document('Artists 2026'));
  await file('dist' + encodedArtist + '/index.html', document('Ария SEO'));
  await file('dist/sitemap.xml', `<urlset><url><loc>${origin}/</loc></url><url><loc>${origin}/headliners/2027</loc></url><url><loc>${origin}/headliners/2026</loc></url><url><loc>${origin}${encodedArtist}</loc></url></urlset>`);
  await file('dist/api/data', JSON.stringify({
    festival: { year: 2027 },
    headliners: [{ id: 'hl-чайф', years: [2026] }, { id: 'hl-ария', years: [2026] }],
    schedule: [{ id: 'ren-tv-2026-07-09-16:00-КАЛИНОВ МОСТ' }],
    autographs: [{ id: 'auto-2026-07-09-18:00-F.P.G.' }],
    foodcourt: [{ id: 'new-food-court' }],
    stages: [{ id: 'ren-tv' }],
    mapPois: { features: [{ properties: { id: 'new-poi' } }] },
  }));
  const catalog = JSON.parse(await readFile(path.join(temporary,'dist/api/data'),'utf8'));
  const valid = new Set(['/','/privacy','/map','/schedule','/schedule/full','/autographs','/favorites','/foodcourt','/rules','/settings','/help','/chat','/wishes','/quiz','/packing','/headliners/2027','/headliners/2026','/map/new-poi']);
  for (const [field,prefix] of Object.entries({headliners:'/headliners/',schedule:'/schedule/live/',stages:'/schedule/full/',foodcourt:'/foodcourt/',autographs:'/autographs/'})) {
    for(const row of catalog[field]) valid.add(prefix+row.id.replaceAll('.','~2E'));
  }
  documents=createHTTP(async(req,res)=>{
    const raw=req.headers['x-uletay-path']||'';
    const route=decodeURIComponent(raw.split('?')[0]);
    if(req.url!='/api/public-document') return res.writeHead(400).end();
    if (route==='/headliners'||route==='/headliners/') return res.writeHead(301,{Location:'/headliners/2027'+raw.slice(route.length)}).end();
    if (route==='/sitemap.xml') return res.end(await readFile(path.join(temporary,'dist/sitemap.xml')));
    if (!valid.has(route)) return res.writeHead(404).end();
    res.setHeader('Content-Type','text/html');
    res.end(route==='/privacy'?await readFile(path.join(temporary,'dist/privacy/index.html')):document(route===decodeURIComponent(encodedArtist)?'Ария SEO · live':route));
  });
  await new Promise(resolve=>documents.listen(0,'127.0.0.1',resolve));
  for (const name of ['nginx.security-headers.conf', 'nginx.spa-routes.map', 'nginx.spa-locations.conf']) {
    const content = await readFile(new URL('../deploy/' + name, import.meta.url), 'utf8');
    await file('deploy/' + name, content.replaceAll('__DEPLOY_PATH__', nginxPath(temporary)).replaceAll('__FESTIVAL_YEAR__', '2027').replaceAll('__CMS_PORT__',String(documents.address().port)));
  }
  await file('logs/.keep', '');
  await file('temp/.keep', '');
  await file('nginx.conf', `
worker_processes 1;
pid nginx.pid;
error_log logs/error.log;
events { worker_connections 128; }
http {
  access_log off;
  default_type text/html;
  include deploy/nginx.spa-routes.map;
  server {
    listen 127.0.0.1:${port};
    server_name localhost;
    location = /api/data { root ${nginxPath(temporary)}/dist; default_type application/json; }
    location /assets/ { root ${nginxPath(temporary)}/dist; try_files $uri =404; }
    include deploy/nginx.spa-locations.conf;
  }
}
`);
  const args = ['-p', nginxPath(temporary) + '/', '-c', 'nginx.conf'];
  const configTest = spawnSync(nginx, [...args, '-t'], { encoding: 'utf8', windowsHide: true });
  assert.equal(configTest.status, 0, configTest.error?.message ?? configTest.stderr);
  processHandle = spawn(nginx, args, { stdio: 'ignore', windowsHide: true });
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(origin);
      await response.text();
      break;
    } catch (error) {
      if (attempt >= 40) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  const result = await checkWebRoutes(origin);
  assert.deepEqual(result.failures, [], result.failures.join('\n'));
  for (const suffix of ['', '?utm_source=refresh']) {
    const response = await fetch(origin + encodedArtist + suffix);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Ария SEO · live/, 'current CMS documents take precedence over static pages');
  }
  console.log(`test-web-routes: actual nginx passed ${result.requests + 2} HTTP checks`);
} finally {
  if(documents?.listening) await new Promise(resolve=>documents.close(resolve));
  for (const socket of proxySockets) socket.destroy();
  if (publicProxy?.listening) await new Promise((resolve) => publicProxy.close(resolve));
  if (processHandle) {
    spawnSync(nginx, ['-p', nginxPath(temporary) + '/', '-c', 'nginx.conf', '-s', 'quit'], { windowsHide: true });
    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        await readFile(path.join(temporary, 'nginx.pid'));
      } catch (error) {
        if (error.code === 'ENOENT') break;
        throw error;
      }
      assert.ok(attempt < 49, 'nginx did not shut down');
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  assert.equal(path.dirname(temporary), path.resolve(tmpdir()));
  assert.ok(path.basename(temporary).startsWith('uletay-web-routes-'));
  await rm(temporary, { recursive: true, force: true });
}
