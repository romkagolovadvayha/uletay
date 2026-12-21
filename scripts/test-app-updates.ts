import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  APP_STORE_IDS, compareAppVersions, isAppStore, isAppVersion, parseAppFeedback, parseUpdatePolicy,
  type UpdatePolicy,
} from '../shared/app-engagement';
import {
  canRequestReview, findUpdate, nextCheckDelay, recordUsage, resolveStore, shouldShowUpdate,
  type Installation,
} from '../src/utils/appUpdates';

const DAY = 86_400_000;
const installedAt = new Date(2026, 0, 5, 12).getTime();
const play: Installation = { store: 'play', version: '1.0.9', build: 31 };
const release: UpdatePolicy = { latestVersion: '1.0.10', latestBuild: 32, minimumVersion: null, message: 'Исправления' };

test('the Android installer takes priority over the packaged channel, with no guessed store', () => {
  assert.equal(resolveStore('com.android.vending', 'rustore'), 'play');
  assert.equal(resolveStore('ru.vk.store', 'play'), 'rustore');
  assert.equal(resolveStore(null, 'rustore'), 'rustore');
  assert.equal(resolveStore('unknown', 'play'), 'play');
  for (const channel of [undefined, '', 'ios', 'internal']) assert.equal(resolveStore(null, channel), null);
  assert.deepEqual(APP_STORE_IDS.filter(isAppStore).slice().sort(), ['ios', 'play', 'rustore']);
  for (const invalid of [null, [], 'android', 'google', 'appstore']) assert.equal(isAppStore(invalid), false);
});

test('versions compare numerically and invalid strings cannot enter a policy', () => {
  assert(compareAppVersions('1.0.10', '1.0.9') > 0);
  assert(compareAppVersions('1.2.99', '1.10.0') < 0);
  assert(compareAppVersions('2.0.0', '1.99.99') > 0);
  assert.equal(compareAppVersions('1.0.24', '1.0.24'), 0);
  for (const version of [null, 1, '1.2', 'v1.2.3', '01.2.3', '1.0.1-beta', '1.0.0.1', '1.2.1000000']) {
    assert.equal(isAppVersion(version), false);
    assert.equal(parseUpdatePolicy({ ...release, latestVersion: version }), null);
  }
  assert.throws(() => compareAppVersions('bad', '1.0.0'));
});

test('offline failures retry sooner, missing or malformed policies cannot trigger an update', () => {
  assert.equal(nextCheckDelay(false), 60_000);
  assert.equal(nextCheckDelay(true), 30 * 60_000);
  const disabled = parseUpdatePolicy({ latestVersion: null, minimumVersion: null, message: '' });
  assert(disabled);
  assert.equal(findUpdate(play, disabled), null);
  for (const raw of [null, undefined, {}, [], '<html>offline</html>', { ...release, minimumVersion: '1.0.11' },
    { ...disabled, minimumVersion: '1.0.1' }, { ...disabled, latestBuild: 1 },
    { ...release, message: '\u0000' }, { ...release, message: 'a'.repeat(401) }]) {
    assert.equal(parseUpdatePolicy(raw), null);
  }
  for (const latestBuild of ['32', 0, -1, 1.5, NaN, Infinity, 2_100_000_001]) {
    assert.equal(parseUpdatePolicy({ ...release, latestBuild }), null);
  }
  assert.equal(parseUpdatePolicy({ ...release, latestBuild: 2_100_000_000 })?.latestBuild, 2_100_000_000);
});

test('version-only releases stay compatible and an equal version needs a newer build', () => {
  const legacy = parseUpdatePolicy({ latestVersion: '1.0.10', minimumVersion: null, message: '  Готово  ' });
  assert(legacy);
  for (const store of APP_STORE_IDS) {
    const current = { ...play, store };
    assert.equal(findUpdate(current, legacy)?.message, 'Готово');
    assert.equal(findUpdate(current, { ...legacy, latestVersion: current.version }), null);
    assert.equal(findUpdate(current, { ...release, latestVersion: '1.0.8' }), null);
    const rebuild = { ...release, latestVersion: current.version };
    assert.equal(findUpdate(current, rebuild)?.required, false);
    assert.equal(findUpdate(current, { ...rebuild, latestBuild: current.build }), null);
    assert.equal(findUpdate(current, { ...rebuild, latestBuild: 1 }), null);
  }
});

test('Android code must increase even for required releases, iOS may restart numbering on a new version', () => {
  for (const latestBuild of [1, play.build]) {
    const reset = { ...release, latestBuild, minimumVersion: release.latestVersion };
    for (const store of ['play', 'rustore'] as const) assert.equal(findUpdate({ ...play, store }, reset), null);
    assert.equal(findUpdate({ ...play, store: 'ios' }, reset)?.required, true);
  }
  assert.equal(findUpdate(play, { ...release, minimumVersion: play.version })?.required, false);
  assert.equal(findUpdate(play, { ...release, minimumVersion: '1.0.8' })?.required, false);
  assert.equal(findUpdate(play, { ...release, minimumVersion: '1.0.10' })?.required, true);
});

test('Later defers just this release for 24 hours, never manual checks or mandatory updates', () => {
  const update = findUpdate(play, release);
  assert(update);
  const later = update.id + ':' + installedAt;
  const soon = installedAt + DAY - 1;
  assert(shouldShowUpdate(update, false, null, soon));
  assert(!shouldShowUpdate(update, false, later, soon));
  assert(shouldShowUpdate(update, false, later, soon + 1));
  assert(shouldShowUpdate(update, true, later, soon));
  assert(shouldShowUpdate({ ...update, required: true }, false, later, soon));
  assert(shouldShowUpdate(update, false, update.id + ':bad', soon));
  assert(shouldShowUpdate(update, false, later, installedAt - 1));
  for (const other of [findUpdate(play, { ...release, latestBuild: 33 }),
    findUpdate(play, { ...release, latestVersion: '1.0.11' }), findUpdate({ ...play, store: 'rustore' }, release)]) {
    assert(other);
    assert(shouldShowUpdate(other, false, later, soon));
  }
});

test('review eligibility requires both seven full days and use on five distinct local dates', () => {
  let usage = recordUsage(null, installedAt, installedAt);
  for (let i = 1; i < 10; i++) usage = recordUsage(JSON.stringify(usage), installedAt, installedAt + i * 60_000);
  assert.equal(usage.days, 1);
  for (const day of [2, 3, 5]) usage = recordUsage(JSON.stringify(usage), installedAt, installedAt + day * DAY);
  assert.equal(usage.days, 4);
  assert(!canRequestReview(usage, play.version, installedAt + 10 * DAY));
  usage = recordUsage(JSON.stringify(usage), installedAt, installedAt + 6 * DAY);
  assert.equal(usage.days, 5);
  assert(!canRequestReview(usage, play.version, installedAt + 7 * DAY - 1));
  assert(canRequestReview(usage, play.version, installedAt + 7 * DAY));
});

test('review cooldown survives relaunch and requires 180 days plus a different version', () => {
  const attempt = installedAt + 7 * DAY;
  const previous = JSON.stringify({ first: installedAt, days: 5, attempt, attemptedVersion: play.version });
  const usage = recordUsage(previous, 0, attempt + DAY);
  assert.equal(usage.first, installedAt);
  assert.equal(usage.days, 5);
  assert(!canRequestReview(usage, '1.0.10', attempt + 180 * DAY - 1));
  assert(canRequestReview(usage, '1.0.10', attempt + 180 * DAY));
  assert(!canRequestReview(usage, play.version, attempt + 365 * DAY));
  for (const saved of ['{', 'null', '{"days":-5,"attempt":"bad"}']) {
    const restored = recordUsage(saved, attempt + DAY, attempt);
    assert.equal(restored.days, 1);
    assert.equal(restored.first, attempt);
    assert(!canRequestReview(restored, play.version, attempt));
  }
});

test('private feedback accepts all five ratings and discards unrelated fields', () => {
  const valid = { store: 'ios', version: '1.0.9', rating: 5, requestId: 'a_1-'.repeat(4), comment: 'Удобно\nСпасибо' };
  for (const rating of [1, 2, 3, 4, 5]) {
    assert.deepEqual(parseAppFeedback({ ...valid, rating, comment: ' Удобно\r\nСпасибо ', extra: true }), { ...valid, rating });
  }
  assert(parseAppFeedback({ ...valid, requestId: 'a'.repeat(64), comment: 'б'.repeat(1000) }));
  for (const invalid of [{ rating: 0 }, { rating: 6 }, { rating: 2.5 }, { rating: '5' },
    { requestId: 'a'.repeat(15) }, { requestId: 'a'.repeat(65) }, { requestId: 'a'.repeat(16) + '!' },
    { store: 'other' }, { version: 'bad' }, { comment: '   ' }, { comment: 'a'.repeat(1001) }]) {
    assert.equal(parseAppFeedback({ ...valid, ...invalid }), null);
  }
});
