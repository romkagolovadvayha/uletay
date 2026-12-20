import { readFileSync } from 'node:fs';
import type { AppData } from '../src/types';
import {
  decodeSeoRouteId,
  encodeSeoRouteId,
  festivalEndDateTime,
} from '../src/seo/seoRouteUtils';
import { buildWebStructuredData } from '../src/seo/structuredData';
import { resolveSeoMeta } from '../src/seo/routeSeo';
import { DEFAULT_SOCIAL_IMAGE_URL } from '../src/seo/site';
import { createDocumentRenderer } from './document-renderer';
import { publicFestival, publicRules, publicArtists } from '../shared/public-facts';
import { validateAppData } from '../shared/app-data-validation';
import { readRules } from '../cms/src/lib/rules-editor';
import { applyWebLineup } from '../src/utils/webLineup';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`check-seo-utils: ${message}`);
  }
}

const encodedId = encodeSeoRouteId('artist/F.P.G.');
assert(encodedId === 'artist~2FF~2EP~2EG~2E', 'unsafe route id was not escaped');
assert(decodeSeoRouteId(encodedId) === 'artist/F.P.G.', 'route id did not round-trip');
assert(
  festivalEndDateTime('2026-07-10', '23:30', '00:30') ===
    '2026-07-11T00:30:00+04:00',
  'overnight event did not roll over to the next day',
);

const data = JSON.parse(
  readFileSync(new URL('../cms/seed/content.json', import.meta.url), 'utf8'),
) as AppData;
const otava = data.headliners.find((item) => item.id === 'hl-отава-ё');
assert(otava, 'known image regression fixture is missing');
const lumen = data.headliners.find((item) => item.id === 'hl-lumen');
assert(lumen, 'LUMEN SEO regression fixture is missing');

const lumenMeta = resolveSeoMeta(
  {
    routes: [{ name: 'HeadlinerDetail', params: { headlinerId: lumen.id } }],
    index: 0,
  },
  data,
);
for (const name of ['ChatTab', 'Chat']) {
  const meta = resolveSeoMeta({routes:[{name}],index:0},data);
  assert(meta.path === '/chat' && meta.noIndex, 'chat must have its own non-indexable metadata');
}
const wishesMeta=resolveSeoMeta({routes:[{name:'ArtistWishes'}],index:0},data);
assert(wishesMeta.path === '/wishes' && !wishesMeta.noIndex, 'wishes must be an indexable page of its own');
for (const [name, path] of [['PackingList', '/packing'], ['UletayQuiz', '/quiz']]) {
  const meta = resolveSeoMeta({ routes: [{ name }], index: 0 }, data);
  assert(meta.path === path && meta.noIndex, `${name} must retain its own non-indexable metadata`);
}
assert(resolveSeoMeta({routes:[{name:'HelpTab'}],index:0},data).path === '/help','help must not canonicalize to the homepage');
const requestedArtist={...lumen,id:'requested-artist',name:'Желаемый артист',years:[]};
const requestedMeta=resolveSeoMeta({routes:[{name:'HeadlinerDetail',params:{headlinerId:requestedArtist.id}}],index:0},{...data,headliners:[requestedArtist]});
assert(!requestedMeta.title.includes('участник') && !requestedMeta.description.includes('участник'), 'a requested artist must not be presented as an announced participant');
for (const year of [2027, 2026]) {
  const meta = resolveSeoMeta(
    { routes: [{ name: 'HeadlinersMain', params: { year: String(year) } }], index: 0 },
    data,
  );
  assert(meta.path === `/headliners/${year}`, `year ${year} has wrong path`);
  assert(meta.title.startsWith(`Хедлайнеры ${year}`), `year ${year} has wrong title`);
  assert(!meta.noIndex, `year ${year} is not indexable`);
}
assert(lumenMeta.path === '/headliners/hl-lumen', 'indexed artist URL changed');
assert(lumenMeta.description.startsWith('LUMEN —'), 'artist name is missing from description');
assert(
  lumenMeta.description.includes('фестиваля УЛЕТАЙ'),
  'festival context is missing from description',
);
assert(
  !lumenMeta.description.includes('There are several artists'),
  'untrusted Last.fm biography leaked into description',
);
assert(lumenMeta.description.length <= 160, 'artist description exceeds 160 characters');

const withBrokenImage: AppData = {
  ...data,
  headliners: data.headliners.map((item) =>
    item.id === otava.id
      ? { ...item, imageUrl: 'https://broken.example/otava.webp' }
      : item,
  ),
};
const jsonLd = buildWebStructuredData(
  {
    title: 'Отава Ё',
    siteName: 'УЛЕТАЙ',
    description: 'Страница артиста',
    path: '/headliners/hl-отава-ё',
  },
  withBrokenImage,
);
const graph = jsonLd['@graph'];
assert(Array.isArray(graph), 'JSON-LD graph is missing');
const artist = graph.find(
  (node) => typeof node === 'object' && node?.['@type'] === 'MusicGroup',
);
assert(artist?.image === DEFAULT_SOCIAL_IMAGE_URL, 'known broken schema image was advertised');

const first = { ...lumen, id: 'wish-confirmed', years: [2027], description: 'Артист из пожеланий сообщества. Участие в фестивале не подтверждено.' };
const fixture = {
  ...data, revision: '7'.repeat(64), festival: { ...data.festival, year: 2027, ageRating: '18+' },
  headliners: [...data.headliners, first, requestedArtist], rules: [],
};
const shell = '<html><head></head><body><div id="root"></div></body></html>';
const render = createDocumentRenderer(fixture, shell);
const lineup = render('/headliners/2027')!;
const home = render('/')!;
assert(home.includes('Сарапульский район') && home.includes('href="/rules"') && home.includes('href="/schedule"'), 'home must contain dates, location and direct links');
assert(home.includes('rel="preload"') && !lineup.includes('rel="preload"'), 'hero priority is only needed on home');
assert(lineup.includes('overflow-y:auto') && lineup.includes('href="/headliners/wish-confirmed"'), 'lineup is accessible without JavaScript');
assert(lineup.includes('name="uletay-revision" content="' + fixture.revision + '"'), 'preview has the snapshot revision');
const embedded = lineup.match(/id="festival-lineup-data" type="application\/json">([^<]+)</)?.[1];
assert(embedded, 'lineup preview missing');
const preview = applyWebLineup(data, {
  getElementById: () => ({ textContent: embedded }),
  querySelector: () => ({ getAttribute: () => fixture.revision }),
} as unknown as Document);
assert(preview.headliners.some(a => a.id === first.id), 'new lineup must be visible before the full catalog');
assert(!render('/headliners/wish-confirmed')?.includes('не подтверждено'), 'confirmed artist cannot retain a wish disclaimer');
assert(!render('/headliners/2026')?.includes('"@type":"Festival"'), 'archive cannot advertise the next event');
assert(render('/headliners/2026')?.includes('#festival-2026'), 'archive needs its own identity');
assert(!render('/headliners/requested-artist')?.includes('"@type":"Festival"'), 'wish cannot advertise attendance');
assert(render('/rules')?.includes('Справочная памятка') && render('/rules')?.includes('только на отдельные выступления'), 'age and rule provenance missing');
assert(render('/help')?.includes('112') && render('/map')?.includes('56.608334'), 'help or field coordinates missing');
assert(render('/headliners/unknown-artist-404') === null, 'invented URLs must not return home');
assert(render('/sitemap.xml')?.includes('/headliners/wish-confirmed'), 'new artist missing from sitemap');
assert(!createDocumentRenderer({ ...fixture, headliners: data.headliners }, shell)('/headliners/2027')?.includes('wish-confirmed'), 'removed artist survived new revision');
const legacyShape = { ...fixture, festival: publicFestival(fixture.festival), rules: publicRules([]), headliners: publicArtists(fixture.headliners) };
assert(validateAppData(legacyShape), 'public age and rules must use the existing API contract');
assert(JSON.stringify(publicRules(legacyShape.rules)) === JSON.stringify(legacyShape.rules), 'repeated normalization duplicates visitor notes');
const draft = [{ id: 'tickets', label: 'Билеты', blocks: [{ title: 'Вход' }] }];
const form = new FormData();
form.set('checked','2026-01-01');
form.set('change','Обновлены условия входа');
form.set('source','https://uletayfest.ru/');
form.set('label0','Вход');
for (const index of [0, 1]) for (const key of ['title','paragraphs','items','label','url']) form.set('0.' + index + '.' + key, '');
form.set('0.0.paragraphs','Подтверждённые условия входа');
const published = readRules(form, draft, 2027);
const publishedHtml = createDocumentRenderer({ ...fixture, rules: published }, shell)('/rules')!;
assert(publishedHtml.includes('Подтверждённые условия входа') && !publishedHtml.includes('Справочная памятка'), 'new CMS rules did not replace reference');
assert(!JSON.stringify(publicRules(published, 2028)).includes('Подтверждённые условия входа'), 'rules from a previous season leaked into a new one');
console.log('check-seo-utils: routes, dates, previews, archive, schema, rules, age, current lineup and image fallback passed');
