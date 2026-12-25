import assert from 'node:assert/strict';
import { createRequire, Module } from 'node:module';
import { festivalInfo, stages } from '../src/data/schedule';
import type { FestivalHomeModel } from '../src/screens/festivalHomeModel';
import type { SchedulePerformance } from '../src/types';
import { parseDateTime } from '../src/utils/performanceTime';

// The unused stage color helper imports the native API config. Keep the actual
// date calculations and program selection runnable in Node without an app.
const load = createRequire(import.meta.url);
const config = load.resolve('../src/config/api');
load.cache[config] = Object.assign(new Module(config), { loaded: true });
const { getFestivalHomeHero, homeEventActions } =
  load('../src/screens/FestivalHomeProgram') as typeof import('../src/screens/FestivalHomeProgram');
delete load.cache[config];

const festival = { ...festivalInfo, year: 2027, startDate: '2027-07-07', endDate: '2027-07-11' };
const slot = (id: string, startTime: string, endTime: string): SchedulePerformance => ({
  id, artist: id, headlinerId: id, date: festival.startDate, stageId: 'south', startTime, endTime,
});
const model: FestivalHomeModel = {
  festival, stages, hasCurrent: true, lineupYear: festival.year, artists: [],
  schedule: [
    slot('earlier', '15:00', '15:20'),
    slot('first', '16:00', '17:00'),
    slot('second', '16:00', '17:00'),
    slot('next', '17:00', '18:00'),
    { ...slot('last', '23:50', '00:20'), date: festival.endDate },
  ],
  autographs: [{ ...slot('next', '17:30', '18:00'), location: 'Палаточный городок' }],
};

const before = getFestivalHomeHero(model, parseDateTime(festival.startDate, '11:59'), []);
assert.equal(before.finished, false);
assert.equal(before.program, null);
assert.equal(before.intro, 'Увидимся на');
assert.deepEqual(before.titleParts, ['Улетай ', 2027]);
assert.ok(before.eyebrow.startsWith(festival.locationShort));
const noon = parseDateTime(festival.startDate, '12:00');
const empty = getFestivalHomeHero({ ...model, schedule: [], autographs: [] }, noon, []);
assert.deepEqual(empty.program, [], 'An empty program still shows the links once the festival starts');

const live = getFestivalHomeHero(
  model, parseDateTime(festival.startDate, '16:15'), ['artist:second', 'auto:next'],
);
assert.equal(live.intro, null);
assert.equal(live.titleParts.join(''), 'Улетай 2027');
assert.equal(live.eyebrow, 'Фестиваль идёт');
assert.deepEqual(live.program?.map(({ key, label, saved }) => [key, label, saved]), [
  ['perf:second', undefined, false],
  ['perf:next', 'Далее', false],
  ['auto:next', 'В плане', true],
]);
assert.equal(live.program?.[2].subtitle, 'Автографы');
const midnight = getFestivalHomeHero(model, parseDateTime('2027-07-12', '00:00'), []);
assert.equal(midnight.program?.[0].status, 'live');
const finished = getFestivalHomeHero(model, parseDateTime('2027-07-12', '00:20'), []);
assert.equal(finished.finished, true);
assert.equal(finished.eyebrow, 'Спасибо за этот фестиваль');
assert.equal(finished.program, null);

const toggles: string[] = [];
const destinations: unknown[] = [];
const actions = homeEventActions(
  { navigate: (...args: unknown[]) => { destinations.push(args); } },
  {
    toggleFavorite: (id) => { toggles.push('performance ' + id); },
    toggleAutographFavorite: (id) => { toggles.push('autograph ' + id); },
  },
);
for (const event of live.program!.slice(1)) {
  actions.toggle(event);
  actions.open(event);
}
assert.deepEqual(toggles, ['performance next', 'autograph next']);
assert.deepEqual(destinations, [
  ['ScheduleTab', { state: { index: 0, routes: [{ name: 'LiveDetail', params: { performanceId: 'next' } }] } }],
  ['ScheduleTab', { state: { index: 0, routes: [{ name: 'AutographDetail', params: { sessionId: 'next' } }] } }],
]);
console.log('Home hero: countdown, empty program, live priorities, actions and final overnight event passed.');
