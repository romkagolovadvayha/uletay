import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import { require as load } from 'tsx/cjs/api';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
// Simulate a mobile page and run the real lifecycle callbacks. No videos or
// browser services are requested when running this test in CI.
const home = read('src/screens/FestivalHomeView.tsx');
assert.doesNotMatch(home, /toggleSeconds|showSeconds|video\.toggle|Скрыть секунды|Показать секунды/);
assert.match(home, /muted loop playsInline controls=\{false\}/);
assert.match(read('src/components/CountdownTimer.tsx'), /value: pad\(countdown.seconds\), label: 'СЕКУНД'/);
const hero = await build({entryPoints:['src/hooks/useHeroVideo.web.ts'], platform:'node',
  format:'cjs', bundle:true, write:false, external:['react']});
const mobile = new EventTarget(), network = new EventTarget(), reduced = new EventTarget();
const frames = new Map(), effects = [], state = [], mediaCalls = [];
const mediaElement = { muted:false, play() {mediaCalls.push('play');return Promise.resolve();}, pause(){mediaCalls.push('pause');} };
let n=0, intersect;
const heroModule = {exports:{}};
const renderHero = () => {
  let slot = 0;
  effects.length = 0;
  const react = {
    useEffect: fn => effects.push(fn),
    useState: initial => { const i=slot++;state[i]??=initial;return [state[i],x=>{state[i]=x;}]; },
  };
  runInNewContext(hero.outputFiles[0].text, {
    module:heroModule, exports:heroModule.exports, require:()=>react, DOMException,
    document:mobile, navigator:{connection:network}, window:{matchMedia:query=>query.includes('reduced-motion')?reduced:{matches:true}},
    requestAnimationFrame:fn=>{frames.set(++n,fn);return n;},cancelAnimationFrame:id=>frames.delete(id),
    IntersectionObserver:class {constructor(fn){intersect=isIntersecting=>fn([{isIntersecting}]);}observe(){}disconnect(){}},
  });
  return heroModule.exports.useHeroVideo(true, {current:mediaElement});
};
const nextFrame = () => {const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn());};
assert.equal(renderHero().enabled,false);
const stopMotion = effects[0]();
nextFrame();
assert.equal(renderHero().enabled,false,'The poster is the first frame');
nextFrame();
assert.equal(renderHero().enabled,true,'Mobile video starts automatically without a click or a catalog response');
const stopPlayback = effects[1]();
intersect(true);
assert.equal(mediaElement.muted,true);
mobile.hidden=true; mobile.dispatchEvent(new Event('visibilitychange'));
mobile.hidden=false; mobile.dispatchEvent(new Event('visibilitychange'));
intersect(false);
assert.deepEqual(mediaCalls,['play','pause','play','pause']);
for (const [target, key, blocked] of [[network,'saveData',true],[network,'effectiveType','2g'],[reduced,'matches',true]]) {
  target[key]=blocked; target.dispatchEvent(new Event('change'));nextFrame();nextFrame();
  assert.equal(renderHero().enabled,false);
  delete target[key];target.dispatchEvent(new Event('change'));nextFrame();nextFrame();
  assert.equal(renderHero().enabled,true);
}
mediaElement.play=async()=>{throw new DOMException('Autoplay blocked','NotAllowedError');};
intersect(true);await new Promise(resolve=>setImmediate(resolve));
assert.equal(renderHero().failed,true,'Blocked autoplay falls back to the poster');
stopPlayback();
stopMotion();
console.log('Home: seconds, poster, muted mobile playback, pause/resume, reduced motion, data saving and autoplay rejection OK');

const { createDocumentRenderer } = load('./document-renderer.ts', import.meta.url);
const { applyWebLineup } = load('../src/utils/webLineup.ts', import.meta.url);
const { isCatalogPath, pendingWebDocument } = load('../src/utils/webDocument.ts', import.meta.url);

// Exercise the actual publication + client handoff on a first visit and on
// an older snapshot, including new and withdrawn announcements.
const seed = JSON.parse(read('cms/seed/content.json'));
const year = seed.festival.year;
const before = { ...seed, revision: 'a'.repeat(64) };
const after = structuredClone(before);
after.revision = 'b'.repeat(64);
after.headliners = after.headliners.map(artist => ({ ...artist, years: artist.years.filter(value => value !== year) }));
after.headliners[0].years.push(year);
after.headliners[1].years.push(year);
const render = createDocumentRenderer(after, '<html><head></head><body><main id="root"></main></body></html>');
function webDocument(html) {
  const raw = html.match(/<script id="festival-lineup-data" type="application\/json">([^<]+)<\/script>/)?.[1];
  assert.ok(raw);
  return {
    getElementById: key => key === 'festival-lineup-data' ? { textContent: raw } : null,
    querySelector: () => ({ getAttribute: () => after.revision }),
  };
}
for (const path of ['/', '/headliners/' + year]) {
  const page = webDocument(render(path));
  const first = applyWebLineup(before, page);
  assert.equal(first.revision, undefined, 'A partial document must not be treated as a complete API cache');
  assert.equal(first.headliners.filter(a => a.years.includes(year)).length, 2);
  assert.equal(first.headliners[0].id, after.headliners[0].id);
  assert.equal(first.mapPois, before.mapPois);
  assert.equal(applyWebLineup(after, page), after, 'Keep the full catalog on matching revisions');
}
assert.equal(applyWebLineup(before, {querySelector: () => null, getElementById: () => ({textContent:'{'})}), before);
assert.equal(before.revision, 'a'.repeat(64));

for (const pathname of ['/rules', '/map', '/schedule', '/schedule/full', '/autographs', '/foodcourt', '/help', '/wishes']) {
  const markup = render(pathname);
  assert(markup.includes('id="seo-fallback"'), pathname);
  const document = {
    location: { pathname }, querySelector: () => ({ getAttribute: () => after.revision }),
    getElementById: id => id === 'seo-fallback' ? markup : null,
  };
  assert.equal(pendingWebDocument(document, undefined, true), markup, pathname + ' preserves server HTML on first visit');
  assert.equal(pendingWebDocument(document, before.revision, true), markup, pathname + ' ignores stale cache');
  assert.equal(pendingWebDocument(document, after.revision, true), null, pathname + ' skips wait on verified cache');
  assert.equal(pendingWebDocument(document, before.revision, false), null, pathname + ' works offline');
}
for (const path of ['/', '/headliners/2027', '/foodcourt/abc', '/map/abc', '/schedule/live/abc']) assert(isCatalogPath(path));
for (const path of ['/chat', '/settings', '/packing', '/favorites', '/quiz']) assert(!isCatalogPath(path));

const copySource = read('scripts/copy-public-static.mjs');
const analytics = copySource.slice(copySource.indexOf('function analyticsMarkup()'), copySource.indexOf('function patchIndexHtml()'));
const markup = runInNewContext(analytics + '\nanalyticsMarkup().head', { YANDEX_METRIKA_ID: '123456', GOOGLE_TAG_ID: 'G-TEST' });
const script = markup.match(/<script>([\s\S]*?)<\/script>/)[1];
const { outputFiles } = await build({entryPoints:['src/utils/webAnalytics.ts'], bundle:true, write:false, format:'cjs', platform:'browser'});
const tags = [], handlers = new Map();
const location = new URL('https://example.org/?utm_source=fest&code=private&token=secret#private');
const document = {
  title:'Home', referrer:'https://other.test/?secret=keep-out',
  createElement: () => ({dataset:{}}), head:{appendChild: tag=>tags.push(tag)},
  querySelector:()=>null,
};
const window = {location, addEventListener:(name,fn)=>handlers.set(name,fn), removeEventListener:name=>handlers.delete(name),
  setTimeout:fn=>fn, clearTimeout:()=>{}};
const module = {exports:{}};
const runtime = {window, location, document, URL, module, exports:module.exports};
runInNewContext(script, runtime);
runInNewContext(outputFiles[0].text, runtime);
const { trackWebEvent, trackWebPageView } = module.exports;
const manual = () => window.dataLayer.filter(event=>event[1]==='page_view').map(event=>event[2].page_location);
trackWebPageView();
handlers.get('pointerdown')();
tags.find(t=>t.dataset.analytics==='google').onload();
for (const path of ['/headliners/2027','/']) {
  location.pathname = path;
  trackWebPageView();
  trackWebPageView();
}
assert.deepEqual([...manual()], ['https://example.org/?utm_source=fest'], 'Only entry is manual when Enhanced Measurement tracks history');
const hits = window.ym.a.filter(event=>event[1]==='hit');
assert.equal(hits.length,3);
assert.ok(hits.every(event=>event[0]===123456), 'The counter ID follows the deploy setting');
trackWebEvent('vote_success',{year:2027, token:'secret', user:'private', text:'private'});
trackWebEvent('app_store_click',{store:'Google Play',placement:'home'});
assert.equal(window.ym.a.filter(event=>event[1]==='reachGoal').length,2);
assert.equal(window.dataLayer.filter(event=>event[1]==='vote_success').length,1);
assert.doesNotMatch(JSON.stringify([window.ym.a,window.dataLayer]),/secret|private/);
window.gtag=()=>{throw Error('blocked');};
window.ym=()=>{throw Error('blocked');};
assert.doesNotThrow(()=>trackWebEvent('favorite_added',{content_type:'artist'}));

const { outputFiles: worker }=await build({
  entryPoints:['src/utils/installWebOffline.ts'], platform:'node',format:'cjs', write:false,bundle:true,
  external:['react-native'],define:{'process.env.NODE_ENV':'"production"'},
});
const swHandlers = new Map();
let reloads=0;
const sw={controller:null, addEventListener:(name,fn)=>swHandlers.set(name,fn),
  register:async()=>({addEventListener(){},update:async()=>{}})};
const web = {location:{hostname:'example.org',reload(){reloads++;}},setInterval(){}};
const app = {exports:{}};
runInNewContext(worker[0].text,{window:web,navigator:{serviceWorker:sw},document:{readyState:'complete',addEventListener(){}},
  module:app,exports:app.exports,require:()=>({Platform:{OS:'web'}})});
app.exports.installWebOffline();
await new Promise(resolve=>setImmediate(resolve));
sw.controller={};
swHandlers.get('controllerchange')?.();
assert.equal(reloads,0,'A first install must not reload a visitor or duplicate analytics');
console.log('Web audit: published lineup hydration, stale cache handling, SPA page views, private parameters, product events and first PWA install OK');
