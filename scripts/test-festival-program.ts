import { artistFavorites } from '../src/utils/artistSlots';
import assert from 'node:assert/strict';
import { getEventTiming, getEndDateTime, parseDateTime } from '../src/utils/performanceTime';
import {
  buildProgram,
  defaultFilters,
  planTimeline,
  programGroups,
  programView,
  selectProgram,
  type TimedEvent,
} from '../src/components/programEvents';
import { getStageRows } from '../src/utils/scheduleGrid';
import type { SchedulePerformance } from '../src/types';
import { festivalInfo, stages } from '../src/data/schedule';
import { mobileTabs, mobileTabCenter, mobileTabIndex } from '../shared/navigation-bar';

assert.deepEqual(
  mobileTabs.map((tab) => tab.label),
  ['Артисты', 'Карта', 'Главная', 'Программа', 'Ещё'],
);
assert.equal(
  mobileTabs.reduce((total, tab) => total + tab.width, 0),
  100,
);
assert.equal(mobileTabCenter(mobileTabIndex('HomeTab')), 0.5);
for (const [index, tab] of mobileTabs.entries()) {
  assert.equal(mobileTabIndex(tab.name), index);
  assert.ok((tab.width * (320 - 20)) / 100 >= 44, tab.name);
}
assert.equal(mobileTabIndex('Autographs'), mobileTabIndex('ScheduleTab'));
assert.equal(mobileTabIndex('MapTab', true), mobileTabIndex('MoreTab'));
assert.equal(mobileTabIndex('FavoritesTab'), mobileTabIndex('MoreTab'));

const make = (id: string, date: string, startTime: string): SchedulePerformance => ({
  id,
  date,
  startTime,
  endTime: '03:00',
  stageId: 'south',
  artist: 'Архивное имя',
  headlinerId: 'artist',
});
const data = {
  festival: { ...festivalInfo, startDate: '2027-07-07', endDate: '2027-07-11' },
  stages,
  headliners: [{ id: 'artist', name: 'Ёлка', description: '', imageTint: '', years: [2027] }],
  schedule: [
    make('archive', '2026-07-07', '18:00'),
    make('too-early', '2027-07-07', '03:59'),
    make('last-night', '2027-07-12', '01:15'),
    make('encore', '2027-07-08', '00:10'),
    make('same-id', '2027-07-07', '23:30'),
    make('after', '2027-07-12', '04:00'),
  ],
  autographs: [
    { ...make('same-id', '2027-07-07', '17:00'), stageId: 'west' as const, location: 'Павильон' },
    make('archive', '2026-07-07', '20:00'),
  ],
};
const favorites = {
  isFavorite: (id: string) => id === 'encore',
  isAutographFavorite: (id: string) => id === 'same-id',
};
const program = buildProgram(data, favorites);
// The same stored choice survives publication, new time IDs and the last night of the festival.
const before = artistFavorites(data.headliners, []);
const picked = before.update([], 'artist:artist', true);
assert.deepEqual([...before.expand(picked)], ['artist:artist']);
const published = artistFavorites(data.headliners, buildProgram(data));
const selected = new Set(['artist:artist', 'perf:same-id', 'perf:encore', 'perf:last-night']);
assert.deepEqual(published.expand(picked), selected);
assert.deepEqual(published.expand(['perf:encore']), selected);
assert.deepEqual(published.update([], 'perf:same-id', true), picked);
assert.deepEqual(published.update(picked, 'perf:last-night', false), []);
assert.deepEqual(published.expand(['auto:same-id']), new Set(['auto:same-id']));
assert.deepEqual(artistFavorites(data.headliners, [{...program[0], kind:'performance', id:'moved'}]).expand(picked),
  new Set(['artist:artist', 'perf:moved']));
assert.deepEqual(
  program.map((item) => [item.key, item.day]),
  [
    ['autograph:same-id', '2027-07-07'],
    ['performance:same-id', '2027-07-07'],
    ['performance:encore', '2027-07-07'],
    ['performance:last-night', '2027-07-11'],
  ],
);
assert.equal(programView('bad-query-param'), 'schedule');
assert.equal(programView('now'), 'now');
const plan = selectProgram(program, 'plan', defaultFilters, '');
assert.equal(plan.dated, false);
assert.deepEqual(
  plan.matches.map((item) => item.key),
  ['autograph:same-id', 'performance:encore'],
);
assert.equal(selectProgram(program, 'schedule', defaultFilters, '  ЕЛКА ').matches.length, 3);
assert.equal(selectProgram(program, 'autographs', defaultFilters, 'павильон').matches.length, 1);
assert.equal(program[0].place, 'Автографы · Павильон');
const camp = buildProgram(
  { ...data, autographs: [{ ...data.autographs[0], location: 'ПАЛАТОЧНЫЙ ГОРОДОК' }] },
  favorites,
);
const meetings = selectProgram(camp, 'autographs', defaultFilters, 'городок').matches;
assert.deepEqual(meetings.map((meeting) => meeting.place), ['Автографы']);
assert.equal(
  selectProgram(program, 'schedule', { stage: 'south', saved: true }, '').matches[0].id,
  'encore',
);
const missingDate = selectProgram(program, 'schedule', { stage: 'west', saved: false }, '');
assert.equal(missingDate.published, true);
assert.deepEqual(missingDate.matches, []);
assert.equal(selectProgram([], 'schedule', defaultFilters, '').published, false);
const performancesOnly = program.filter((item) => item.kind === 'performance');
assert.equal(selectProgram(performancesOnly, 'autographs', defaultFilters, '').published, false);
assert.equal(selectProgram(performancesOnly, 'now', defaultFilters, '').published, true);

const timed: TimedEvent[] = program.map((item, index) => ({
  ...item,
  progress: 0,
  remainingMinutes: 0,
  status: index === 0 ? 'past' : index === 1 ? 'live' : 'upcoming',
}));
assert.deepEqual(
  programGroups(timed, 'plan').map((section) => section.items.length),
  [3, 1],
);
assert.deepEqual(
  programGroups(timed, 'now').map((section) => [section.period, section.items[0].id]),
  [
    ['live', 'same-id'],
    ['upcoming', 'encore'],
  ],
);
assert.deepEqual(programGroups(timed.slice(0, 1), 'now'), []);
// The festival day rolls over at 04:00, not at calendar midnight.
const midnight = new Date('2027-07-08T00:05:00+04:00');
const start = parseDateTime('2027-07-07', '23:55');
const end = getEndDateTime('2027-07-07', '23:55', '00:15');
assert.deepEqual(getEventTiming(start, end, midnight), { status: 'live', progress: 0.5, remainingMinutes: 10 });
assert.deepEqual(getEventTiming(start, end, start), { status: 'live', progress: 0, remainingMinutes: 20 });
assert.deepEqual(getEventTiming(start, end, end), { status: 'past', progress: 0, remainingMinutes: 0 });
assert.deepEqual(getEventTiming(start, end, new Date(+start - 1)), {
  status: 'upcoming', progress: 0, remainingMinutes: 1,
});
assert.equal(getEventTiming(start, end, new Date(+end - 1)).remainingMinutes, 1);
const firstDay = timed.slice(0, 3);
const keysAt = (events: TimedEvent[], showPast = false) =>
  planTimeline(events, midnight, showPast).map((row) => row.key);
assert.deepEqual(keysAt(firstDay), ['performance:same-id', 'now', 'performance:encore']);
assert.deepEqual(keysAt(firstDay, true), ['autograph:same-id', 'performance:same-id', 'now', 'performance:encore']);
assert.deepEqual(keysAt([timed[2]]), ['now', 'performance:encore']);
assert.deepEqual(keysAt([timed[0]]), ['now']);
assert.deepEqual(keysAt([timed[0]], true), ['autograph:same-id', 'now']);
assert.deepEqual(keysAt([timed[3]]), ['performance:last-night']);
assert.deepEqual(keysAt([]), []);
const nextDay = new Date('2027-07-08T04:00:00+04:00');
assert.deepEqual(planTimeline([timed[0]], nextDay), []);
assert.deepEqual(planTimeline(firstDay, nextDay, true), firstDay);
assert.deepEqual(
  keysAt([{ ...timed[0], status: 'live' }, { ...timed[1], status: 'past' }, timed[2]]),
  ['autograph:same-id', 'now', 'performance:encore'],
);

// Each stage has its own running order. Align LIVE and the first upcoming set
// across stages even when they have played different numbers of sets.
const day = '2027-07-07';
const night = '2027-07-08';
const stageIds = ['west', 'ren-tv', 'south'] as const;
const sets: SchedulePerformance[] = [
  { ...make('late', night, '01:20'), stageId: 'west', endTime: '01:55' },
  { ...make('afternoon', day, '15:37'), endTime: '16:20' },
  { ...make('over-midnight', day, '23:45'), stageId: 'west', endTime: '00:25' },
  { ...make('ends-now', day, '23:20'), stageId: 'ren-tv', endTime: '00:05' },
  { ...make('starts-now', night, '00:05'), endTime: '00:50' },
  { ...make('evening', day, '20:00'), endTime: '20:30' },
  { ...make('after-break', night, '01:10'), stageId: 'ren-tv', endTime: '01:45' },
  { ...make('encore', night, '00:30'), stageId: 'west', endTime: '01:10' },
  { ...make('tomorrow', night, '04:00'), endTime: '04:40' },
];
const describeRows = ({ rows }: ReturnType<typeof getStageRows>) =>
  rows.map((row) => row.map((slot) => (slot ? [slot.performance.id, slot.status] : null)));
const grid = getStageRows(sets, day, midnight, stageIds);
assert.equal(grid.liveRow, 2);
assert.deepEqual(describeRows(grid), [
  [null, null, ['afternoon', 'past']],
  [null, ['ends-now', 'past'], ['evening', 'past']],
  [['over-midnight', 'live'], null, ['starts-now', 'live']],
  [['encore', 'next'], ['after-break', 'next'], null],
  [['late', 'soon'], null, null],
]);
assert.equal(grid.rows[2][0]?.progress, 0.5);
assert.equal(grid.rows[2][2]?.progress, 0);
assert.deepEqual(getStageRows([...sets].reverse(), day, midnight, stageIds), grid);

const inBreak = getStageRows(sets, day, midnight, ['ren-tv']);
assert.equal(inBreak.liveRow, null);
assert.deepEqual(describeRows(inBreak), [[['ends-now', 'past']], [['after-break', 'next']]]);
const future = getStageRows(sets, day, new Date('2027-07-06T18:00:00+04:00'), ['south', 'west']);
assert.equal(future.liveRow, null);
assert.deepEqual(describeRows(future), [
  [['afternoon', 'next'], ['over-midnight', 'next']],
  [['evening', 'soon'], ['encore', 'soon']],
  [['starts-now', 'soon'], ['late', 'soon']],
]);
const finished = getStageRows(sets, day, nextDay, stageIds);
assert.equal(finished.liveRow, null);
assert.ok(finished.rows.flat().every((slot) => !slot || slot.status === 'past'));
assert.equal(finished.rows.flat().filter(Boolean).length, sets.length - 1);
const empty = getStageRows([], day, midnight, stageIds);
assert.equal(empty.liveRow, null);
assert.deepEqual(empty.rows, []);

// Do not let an overlapping show displace another stage's next performance.
const overlap = getStageRows(
  [...sets, { ...make('guest', day, '23:55'), stageId: 'west', endTime: '00:15' }],
  day,
  midnight,
  stageIds,
);
assert.equal(overlap.liveRow, 2);
assert.deepEqual(describeRows(overlap).slice(2, 5), [
  [['over-midnight', 'live'], null, ['starts-now', 'live']],
  [['guest', 'live'], null, null],
  [['encore', 'next'], ['after-break', 'next'], null],
]);

const simultaneous = Array.from({ length: 6 }, (_, i) => ({ ...timed[2], key: 'at-once-' + i }));
const later = { ...timed[2], startTime: '02:00' };
assert.equal(programGroups([...simultaneous, later], 'now')[0].items.length, 6);
console.log(
  'PASS: festival program seasons, midnight cutoff, tabs, saved events, search, filters, live groups and stage rows',
);
