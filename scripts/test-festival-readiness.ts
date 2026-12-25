import assert from 'node:assert/strict';
import { rulesSections } from '../src/utils/festivalRulesSearch';
import { offlineWarning, festivalDataSummary } from '../src/utils/festivalOffline';
import type { AppData } from '../src/types';

const tabs = [
  { id: 'entry', label: 'Вход', blocks: [{ title: 'Проход по билету' }, { title: 'Парковка' }] },
  { id: 'tent', label: 'Лагерь', blocks: [
    { items: ['Костёр запрещён'], title: 'Палатка' },
    { paragraphs: ['Парковка за воротами'] },
    { link: { label: 'Скрытая ссылка', url: 'private' } },
  ] },
];
const search = (query: string) => rulesSections(tabs, 'entry', query, url => url !== 'private');
assert.deepEqual(search('  ').map(tab => tab.id), ['entry']);
assert.deepEqual(search('парковка').map(tab => tab.blocks.length), [1, 1]);
assert.equal(search(' ЛАГЕРЬ  КОСТЕР ')[0].blocks[0].title, 'Палатка');
assert.equal(search('лагерь')[0].blocks.length, 2);
assert.equal(search('скрытая').length, 0);
assert.equal(search('нет совпадений').length, 0);
assert.equal(search('')[0].blocks.length, 2);
assert.equal(offlineWarning(false, false, 200, 300), '');
assert.ok(offlineWarning(false, false, 200, 300_200));
assert.ok(offlineWarning(false, true, 200, 300));
assert.ok(offlineWarning(true, false, null, 300));
assert.ok(offlineWarning(false, false, 0, 300));
const data = { festival: { year: 2027, startDate:'2027-07-07',endDate:'2027-07-11' }, schedule: [], autographs: [], headliners: [], foodcourt: [], rules: [],
  mapPois: { features: [{}] } } as unknown as AppData;
assert.match(festivalDataSummary(data), /ещё не опубликовано/);
assert.match(festivalDataSummary(data), /объекты на карте/);
assert.doesNotMatch(festivalDataSummary(data), /автограф-сессии|еда и напитки|правила/);
data.schedule.push({date:'2026-07-10',startTime:'18:00'} as AppData['schedule'][number]);
assert.match(festivalDataSummary(data),/ещё не опубликовано/);
data.schedule.push({date:'2027-07-12',startTime:'01:00'} as AppData['schedule'][number]);
assert.doesNotMatch(festivalDataSummary(data),/ещё не опубликовано/);
console.log('PASS: all-category rule search, stale and offline indicators, unpublished schedule.');
