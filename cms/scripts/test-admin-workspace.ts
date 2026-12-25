import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildAdminSearch,
  canOpenAdminTab,
  adminHref,
  adminSaveRedirect,
  adminSections,
  matchesAdminSearch,
  sectionHref,
  type SectionKey,
} from '../src/lib/admin-navigation';
import { buildOverview } from '../src/lib/admin-overview';
import { parseFoodcourtMenu } from '../src/lib/foodcourt-menu-input';
import { parseFeedbackFilters } from '../src/lib/app-feedback';
import { parsePolicyForm } from '../src/lib/app-updates';
import type { AppData } from '../src/types';

const seed = JSON.parse(
  readFileSync(new URL('../seed/content.json', import.meta.url), 'utf8'),
) as AppData;
assert(matchesAdminSearch('  гарик сукачев ', 'ГАРИК СУКАЧЁВ'));
assert(matchesAdminSearch('  ария 2026', 'АРИЯ', 'Выступление · 2026-07-11'));
assert(!matchesAdminSearch('ария 2027', 'АРИЯ', '2026-07-11'));
assert(matchesAdminSearch('', 'Любая запись'));
const index = buildAdminSearch(seed);
const routes: Record<SectionKey, string> = {
  overview: '/admin?tab=overview',
  schedule: '/admin?tab=schedule',
  headliners: '/admin?tab=headliners',
  autographs: '/admin?tab=autographs',
  stages: '/admin?tab=stages',
  map: '/admin?tab=map',
  foodcourt: '/admin?tab=foodcourt',
  rules: '/admin/rules',
  push: '/admin?tab=push',
  chat: '/admin/chat',
  'app-feedback': '/admin?tab=app-feedback',
  'food-reviews': '/admin/food-reviews',
  festival: '/admin?tab=festival',
  'app-updates': '/admin?tab=app-updates',
  access: '/admin?tab=access',
};
assert.equal(adminSections.length, 15);
assert.equal(adminSections.at(-1)?.key, 'festival');
assert.deepEqual(adminSections.map((section) => section.key).sort(), Object.keys(routes).sort());
for (const { key } of adminSections) assert.equal(sectionHref(key), routes[key]);
for (const role of ['admin', 'owner'] as const) {
  const sections = buildAdminSearch(seed, role).filter((entry) => entry.detail === 'Раздел');
  assert.equal(sections.length, role === 'owner' ? 15 : 13);
  for (const { key, label } of adminSections) {
    const allowed = role === 'owner' || (key !== 'access' && key !== 'app-updates');
    assert.equal(canOpenAdminTab(key, role), allowed, role + ' access to ' + key);
    assert.equal(
      sections.some((s) => s.href === routes[key] && s.title === label),
      allowed,
      role + ' search for ' + key,
    );
  }
}
assert.deepEqual(index, buildAdminSearch(seed, 'admin'), 'Search defaults to the restricted role');

// A season includes repeat artists, debuts and unassigned profiles. The chart covers past years only.
const festival: AppData = {
  ...seed,
  festival: { ...seed.festival, year: 2032 },
  stages: [
    { id: 'south', name: 'Южная сцена', shortName: 'Южная' },
    { id: 'west', name: 'Западная сцена', shortName: 'Западная' },
  ],
  headliners: [
    { ...seed.headliners[0], years: [2032, 2031, 2029, 2029], imageUrl: '/a.jpg' },
    { ...seed.headliners[1], years: [2031, 2031], imageUrl: undefined },
    { ...seed.headliners[2], years: [2032, 2033], imageUrl: undefined },
    { ...seed.headliners[3], years: [], imageUrl: undefined },
  ],
  schedule: [
    { ...seed.schedule[0], date: '2031-07-09', stageId: 'west' },
    { ...seed.schedule[1], date: '2032-07-10', stageId: 'south' },
    { ...seed.schedule[2], date: '2032-07-11', stageId: 'south' },
    { ...seed.schedule[3], date: '2029-07-10', stageId: 'south' },
  ],
  autographs: [{ ...seed.autographs[0], date: '2031-07-10' }],
  foodcourt: [
    {
      ...seed.foodcourt[0],
      category: 'hot',
      menu: [{ title: 'Супы', items: [{ name: 'Борщ', price: '300 ₽' }] }],
      menuImageUrls: [],
    },
    { ...seed.foodcourt[1], category: 'hot', menu: [], menuImageUrls: ['/menu.jpg'] },
    { ...seed.foodcourt[2], category: 'drinks', menu: [], menuImageUrls: [] },
  ],
  festivalMap: { ...seed.festivalMap!, enabled: true },
  mapPois: { ...seed.mapPois!, features: seed.mapPois!.features.slice(0, 1) },
  mapZones: { ...seed.mapZones!, features: seed.mapZones!.features.slice(0, 2) },
  mapPaths: { ...seed.mapPaths!, features: seed.mapPaths!.features.slice(0, 4) },
};
const overview = buildOverview(festival);
assert.deepEqual(overview.metrics, {
  catalog: 4,
  artists: 2,
  first: 1,
  shows: 2,
  stages: 2,
  points: 3,
  paths: 4,
  enabled: true,
  food: 3,
  withMenu: 2,
});
assert.deepEqual(overview.history, [
  { year: 2029, first: 1, total: 1 },
  { year: 2031, first: 1, total: 2 },
]);
assert.equal(overview.programYear, 2032);
assert.deepEqual(
  overview.stageStats.map((row) => [row.label, row.count, row.href]),
  [
    ['Южная', 2, '/admin?tab=schedule&stage=south&year=2032'],
    ['Западная', 0, '/admin?tab=schedule&stage=west&year=2032'],
  ],
);
assert.deepEqual(
  overview.foods.map((row) => [row.count, row.href]),
  [
    [2, '/admin?tab=foodcourt&category=hot'],
    [1, '/admin?tab=foodcourt&category=drinks'],
    [0, '/admin?tab=foodcourt&category=desserts'],
  ],
);
assert.deepEqual(
  overview.tasks.map((task) => task.done),
  [false, false, false, true, true],
);
assert.deepEqual(
  overview.tasks
    .filter((task) => !task.done)
    .map((task) => task.href)
    .sort(),
  [
    '/admin?tab=autographs&edit=new',
    '/admin?tab=foodcourt&status=no-menu',
    '/admin?tab=headliners&year=2032&status=no-photo',
  ],
);
const archive = buildOverview({
  ...festival,
  schedule: [
    ...festival.schedule.filter((item) => !item.date.startsWith('2032-')),
    { ...festival.schedule[0], date: '2033-07-10' },
  ],
  autographs: [{ ...festival.autographs[0], date: '2032-07-10' }],
  festivalMap: { ...festival.festivalMap!, enabled: false },
});
assert.equal(archive.metrics.shows, 0);
assert.equal(archive.programYear, 2031);
assert.deepEqual(
  archive.stageStats.map((row) => row.count),
  [0, 1],
);
assert(archive.stageStats.every((row) => row.href.endsWith('&year=2031')));
assert(archive.tasks.some((task) => !task.done && task.href === '/admin?tab=schedule&edit=new'));
assert(archive.tasks.some((task) => task.done && task.href === '/admin?tab=autographs&year=2032'));
assert(archive.tasks.some((task) => !task.done && task.href === '/admin?tab=map'));
const empty = buildOverview({
  ...festival,
  schedule: [],
  headliners: [],
  autographs: [],
  foodcourt: [],
  mapPois: undefined,
  mapZones: undefined,
  mapPaths: undefined,
});
assert.deepEqual(empty.history, []);
assert.equal(empty.programYear, 0);
assert.equal(empty.metrics.points, 0);
assert.equal(empty.metrics.paths, 0);
assert(
  empty.tasks.every((task) => !task.done),
  'An enabled but empty map is not ready',
);
assert.deepEqual(
  parseFeedbackFilters(new URLSearchParams('store=android&status=all&page=-2&rating=9')),
  {
    store: undefined,
    status: undefined,
    rating: undefined,
    page: undefined,
  },
);
const policy = new FormData();
for (const [key, value] of Object.entries({
  store: 'play',
  latestVersion: '1.2.10',
  latestBuild: '',
  minimumVersion: '',
  message: '',
  revision: '0',
}))
  policy.set(key, value);
assert.equal(typeof parsePolicyForm(policy), 'string', 'Unpublished releases must not be promoted');
policy.set('published', 'yes');
assert.deepEqual(parsePolicyForm(policy), {
  store: 'play',
  revision: 0,
  policy: { latestVersion: '1.2.10', latestBuild: null, minimumVersion: null, message: '' },
});
policy.delete('latestBuild');
assert.equal(typeof parsePolicyForm(policy), 'object', 'Build number can be omitted entirely');
for (const invalid of ['-1', '0', '1.2', '1e3', '2100000001']) {
  policy.set('latestBuild', invalid);
  assert.equal(typeof parsePolicyForm(policy), 'string');
}
policy.set('latestBuild', '2100000000');
policy.set('minimumVersion', '1.2.9');
assert.equal(
  typeof parsePolicyForm(policy),
  'string',
  'Require explicit confirmation before enforcing updates',
);
policy.set('confirmMinimum', 'yes');
assert.equal(typeof parsePolicyForm(policy), 'object');
policy.set('minimumVersion', '1.2.11');
assert.equal(typeof parsePolicyForm(policy), 'string');
policy.set('disable', '1');
assert.deepEqual(parsePolicyForm(policy), {
  store: 'play',
  revision: 0,
  policy: { latestVersion: null, latestBuild: null, minimumVersion: null, message: '' },
});
for (const [tab, filters] of [
  ['headliners', { q: 'Чиж & Co + Ёж', year: '2032', page: '7', status: 'no-photo' }],
  ['schedule', { year: '2032', stage: 'south', date: '2032-07-10', status: 'overlap' }],
  ['autographs', { q: 'Сцена №1', stage: 'west', date: '2032-07-10', status: 'no-location' }],
  ['foodcourt', { category: 'hot', status: 'no-menu', page: '2' }],
] as const) {
  const target = adminHref(tab, {
    ...filters,
    edit: 'stale',
    ok: '0',
    error: 'old',
    next: '/admin/login',
  });
  const saved = new URL(adminSaveRedirect(tab, target), 'https://admin.invalid');
  assert.equal(saved.pathname, '/admin');
  assert.deepEqual(Object.fromEntries(saved.searchParams), { tab, ok: '1', ...filters });
}
const longQuery = adminSaveRedirect(
  'schedule',
  adminHref('schedule', { q: 'я'.repeat(260), status: '' }),
);
assert.equal(new URL(longQuery, 'https://admin.invalid').searchParams.get('q'), 'я'.repeat(200));
assert(!longQuery.includes('status='));
for (const target of [
  'https://other.test/admin?tab=headliners&page=3',
  '//other.test/admin?tab=headliners&status=no-photo',
  '/api/data?tab=headliners&year=2031',
  '/admin?tab=foodcourt&category=hot',
  '/admin/chat?tab=headliners&q=irrelevant',
]) {
  assert.equal(adminSaveRedirect('headliners', target), '/admin?tab=headliners&ok=1');
}
assert(!adminSaveRedirect('headliners', '/admin?tab=headliners&edit=stale').includes('edit='));
assert.equal(
  new Set(index.map((item) => item.href)).size,
  index.length,
  'Search targets must be unique',
);
for (const tab of ['headliners', 'schedule', 'autographs', 'foodcourt'] as const) {
  for (const item of seed[tab]) {
    const match = index.find((entry) => entry.href === adminHref(tab, { edit: item.id }));
    assert(match, `${tab}/${item.id} must be reachable from search`);
    assert.equal(
      new URL(match.href, 'https://uletayapp.ru').searchParams.get('edit'),
      item.id,
      'Cyrillic and special characters survive navigation',
    );
  }
}
const valid = [
  {
    title: ' Напитки ',
    items: [{ name: ' Лимонад ', price: '200 ₽', portion: '300 мл', description: 'Без сахара' }],
  },
];
const parsed = parseFoodcourtMenu(JSON.stringify(valid));
assert.equal(parsed[0].title, 'Напитки');
assert.equal(parsed[0].items[0].name, 'Лимонад');
assert.equal(parsed[0].items[0].price, '200 ₽');
assert.deepEqual(parseFoodcourtMenu('[]'), [], 'Empty menu explicitly removes all sections');
for (const invalid of [
  'null',
  '{}',
  '{',
  '[null]',
  JSON.stringify([{ title: 'Раздел', items: [] }]),
  JSON.stringify([{ title: 'Раздел', items: [{ name: '', price: '100' }] }]),
  JSON.stringify([{ title: 'Раздел', items: [{ name: 'Блюдо', price: 100 }] }]),
  JSON.stringify(Array(31).fill(valid[0])),
]) {
  assert.throws(() => parseFoodcourtMenu(invalid));
}
assert.throws(() => parseFoodcourtMenu(' '.repeat(100_001)));
for (const vendor of seed.foodcourt) {
  if (vendor.menu?.length) {
    const menu = parseFoodcourtMenu(JSON.stringify(vendor.menu));
    assert.equal(menu.length, vendor.menu.length);
    assert.equal(
      menu.flatMap((section) => section.items).length,
      vendor.menu.flatMap((section) => section.items).length,
    );
  }
}
console.log(
  `Admin workspace: ${index.length} navigation targets, Russian search and menu validation passed.`,
);
