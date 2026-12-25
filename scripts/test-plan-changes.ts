import assert from 'node:assert/strict';
import { buildProgram, defaultFilters, selectProgram } from '../src/components/programEvents';
import { eventCopy } from '../src/components/festivalEvent';
import { festivalInfo, stages } from '../src/data/schedule';
import type { SchedulePerformance } from '../src/types';
import { favoriteKey } from '../src/utils/favoriteKeys';
import { artistFavorites } from '../src/utils/artistSlots';
import {
  planConflicts, planConflictLabels, readPlanHistory, updatePlanHistory,
} from '../src/utils/planChanges';

const show: SchedulePerformance = {
  id: 'm', artist: 'Север', date: '2027-07-07', startTime: '23:30', endTime: '00:20',
  headlinerId: 'a', stageId: 'south',
};
const autograph = {
  ...show, artist: 'Луна', date: '2027-07-08', startTime: '00:10', endTime: '00:40',
  location: 'Шатёр',
};
const data = {
  festival: { ...festivalInfo, startDate: '2027-07-07', endDate: '2027-07-11' },
  stages,
  headliners: [],
  schedule: [
    show,
    { ...show, id: 'absent', date: '2026-07-07' },
    { ...show, id: 'touching', endTime: '23:30', startTime: '23:15' },
    { ...show, id: 'short', endTime: '00:15', startTime: '23:55' },
  ],
  autographs: [autograph],
};
const events = buildProgram(data, {
  isFavorite: id => id === 'm',
  isAutographFavorite: () => true,
});
const saved = selectProgram(events, 'plan', defaultFilters, '').matches;
assert.deepEqual(saved.map(event => event.key), ['performance:m', 'autograph:m']);
const [stage, meet] = saved;
assert.equal(meet.day, stage.day);
const [touching, , short] = events;
assert.deepEqual(planConflicts(meet, saved), [{ event: stage, minutes: 10 }]);
assert.deepEqual(planConflicts(touching, saved), []);
assert.deepEqual(planConflicts(short, saved).map(item => item.minutes), [20, 5]);
assert.deepEqual(planConflicts({ ...meet, date: '2027-07-09' }, [stage]), []);
const labels = planConflictLabels(saved);
assert.ok(labels.get(meet.key)?.includes('10 мин · Север'));
assert.ok(labels.get(stage.key)?.includes('10 мин · Луна'));
assert.equal(planConflictLabels([stage]).size, 0);
assert.ok(planConflictLabels([...saved, short]).get(stage.key)?.endsWith('и ещё 1'));

const keys = saved.map(event => favoriteKey(event.kind, event.id));
const initial = updatePlanHistory(readPlanHistory(null), saved, keys, 1);
assert.deepEqual(initial.changes, []);
assert.deepEqual(updatePlanHistory(initial, [], keys, 2), initial);
assert.deepEqual(updatePlanHistory(initial, [{ ...stage, artist: 'Rename' }], keys, 3), initial);
const restored = readPlanHistory(JSON.stringify(initial));
const moved = { ...stage, date: '2027-07-08', startTime: '17:00', endTime: '18:00', place: 'Западная' };
// Use the actual derived favorite keys. A concert can disappear for one
// refresh while its artist stays saved, even under a linked profile.
const profiles = [{ id: 'a', linkedHeadlinerIds: ['artist-a'] }];
const published = artistFavorites(profiles, [stage, meet]);
const favorites = published.update([], 'perf:m', true);
const linked = updatePlanHistory(readPlanHistory(null), [stage, meet],
  [...published.expand([...favorites, 'auto:m'])], 1, published.owner);
const unpublished = artistFavorites(profiles, []);
const gap = updatePlanHistory(readPlanHistory(JSON.stringify(linked)), [],
  [...unpublished.expand(favorites)], 2, unpublished.owner);
assert.equal(gap.slots['perf:m'].startTime, '23:30');
assert.equal(gap.slots['auto:m'], undefined, 'Autographs are independent of artist favorites');
const republish = updatePlanHistory(readPlanHistory(JSON.stringify(gap)), [moved],
  [...published.expand(favorites)], 3, published.owner);
assert.equal(republish.changes.length, 1);
assert.equal(republish.changes[0].previous.startTime, '23:30');
assert.equal(republish.changes[0].current.startTime, '17:00');
const unsaved = updatePlanHistory(gap, [], [], 3, unpublished.owner);
assert.deepEqual(unsaved.slots, {}, 'Unfavoriting the artist during the gap discards the old slot');
assert.deepEqual(updatePlanHistory(unsaved, [moved], [...published.expand(favorites)], 4).changes, []);
assert.deepEqual(readPlanHistory(JSON.stringify({ slots: { 'perf:m': {
  date: '2027-07-07', startTime: '23:30', endTime: '00:20', place: stage.place,
} }, changes: [] })).slots['perf:m'].startTime, '23:30', 'Legacy slots still load');

const history = updatePlanHistory(restored, [moved, meet], keys, 4);
assert.equal(history.changes.length, 1);
assert.equal(history.changes[0].key, stage.key);
assert.equal(history.changes[0].previous.place, stage.place);
assert.equal(history.changes[0].previous.date, stage.date);
assert.equal(history.changes[0].previous.startTime, '23:30');
assert.equal(history.changes[0].current.place, 'Западная');
assert.equal(history.changes[0].current.startTime, '17:00');
assert.deepEqual(updatePlanHistory(readPlanHistory(JSON.stringify(history)), [moved, meet], keys, 5), history);
const venue = updatePlanHistory(history, [moved, { ...meet, place: 'Автографы · Парк' }], keys, 6);
assert.deepEqual(venue.changes.map(change => change.changedAt), [6, 4]);
assert.equal(venue.changes[0].previous.place, meet.place);
const removed = updatePlanHistory(initial, [], [], 7);
assert.deepEqual(removed.slots, {});
assert.deepEqual(updatePlanHistory(removed, [moved], keys, 8).changes, []);
assert.deepEqual(readPlanHistory('broken'), readPlanHistory(null));
assert.deepEqual(readPlanHistory('{"slots":{"bad":{}},"changes":[{}]}'), readPlanHistory(null));
let many = initial;
for (let i = 0; i < 60; i++) {
  many = updatePlanHistory(many, [{ ...stage, place: 'Сцена ' + i }], keys, i);
}
assert.equal(many.changes.length, 50);
assert.equal(many.changes[0].changedAt, 59);

const card = {
  ...stage, status: 'upcoming' as const, subtitle: stage.place, remainingMinutes: 83,
  progress: 0, onPress: () => {}, plan: true, conflict: labels.get(stage.key),
};
assert.equal(eventCopy(card).countdown, 'через 1 ч 23 мин');
assert.ok(eventCopy(card).accessible.includes('Пересечение'));
assert.equal(eventCopy({ ...card, plan: false }).countdown, '');
assert.equal(eventCopy({ ...card, remainingMinutes: 1500 }).countdown, 'через 1 дн. 1 ч');
assert.equal(eventCopy({ ...card, status: 'live', remainingMinutes: 1 }).countdown, 'ещё 1 мин');
assert.equal(eventCopy({ ...card, status: 'past' }).countdown, '');
console.log('PASS: mixed plan, midnight and boundary overlaps, moves, persistence and countdowns');
