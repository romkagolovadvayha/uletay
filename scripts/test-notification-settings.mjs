import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function load(file, imports, globals = {}) {
  const module = { exports: {} };
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(output, { ...globals, module, exports: module.exports, console, require(name) {
    if (name in imports) return imports[name];
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name + '.ts'), imports);
    throw Error('Unexpected import ' + name);
  } }, { filename: file });
  return module.exports;
}

function settingsScenario({ granted = true } = {}) {
  const calls = [];
  let finishRegister;
  const registration = new Promise(resolve => { finishRegister = resolve; });
  const imports = {
    react: React,
    'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
    '../utils/favoriteNotifications': {
      loadNotificationsEnabled: async () => false,
      getNotificationPermissionStatus: async () => granted ? 'granted' : 'denied',
      requestNotificationPermissions: async () => granted,
      saveNotificationsEnabled: async value => { calls.push(['save', value]); },
      cancelAllFavoriteNotifications: async () => { calls.push(['clear-reminders']); },
    },
    '../utils/remotePushNotifications': {
      syncRemotePushSubscription: () => { calls.push(['register']); return registration; },
      unregisterRemotePushSubscription: () => { calls.push(['unregister']); return registration; },
      addRemotePushTokenRefreshListener: () => null,
    },
    '../utils/festivalActivity': { syncFestivalActivities: async events => { calls.push(['activity', events.length]); } },
  };
  const api = load(path.resolve('src/context/NotificationSettingsContext.tsx'), imports);
  let settings;
  function Probe() { settings = api.useNotificationSettings(); return null; }
  renderToStaticMarkup(React.createElement(api.NotificationSettingsProvider, null, React.createElement(Probe)));
  return { settings, calls, finishRegister };
}

const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); };
const failures = [];
async function check(name, test) { try { await test(); console.log('PASS ' + name); } catch (error) { failures.push(error); console.error('FAIL ' + name + ': ' + error.message); } }

await check('local opt-in finishes while the push server is unresponsive', async () => {
  const s = settingsScenario();
  let result;
  const enabling = s.settings.enableNotifications().then(value => { result = value; });
  await flush();
  assert.equal(result, true, 'Local reminders and Live Activity must not wait for remote push registration');
  assert(s.calls.some(([action, value]) => action === 'save' && value === true));
  s.finishRegister(); await enabling;
});
await check('opt-out clears the activity and reminders without waiting for network', async () => {
  const s = settingsScenario();
  let complete = false;
  const disabling = s.settings.disableNotifications().then(() => { complete = true; });
  await flush();
  assert(s.calls.some(([action, value]) => action === 'save' && value === false));
  assert(s.calls.some(([action, count]) => action === 'activity' && count === 0));
  assert(s.calls.some(([action]) => action === 'clear-reminders'));
  assert.equal(complete, true, 'Disabling local features must not wait for the push server');
  s.finishRegister(); await disabling;
});
await check('denied permission never enables notifications or registers a token', async () => {
  const s = settingsScenario({ granted: false });
  assert.equal(await s.settings.enableNotifications(), false);
  assert.equal(s.calls.length, 0);
});
await check('Android creates a channel before requesting notification permission', async () => {
  const calls = [];
  const notifications = {
    AndroidImportance: { HIGH: 4 }, IosAuthorizationStatus: { PROVISIONAL: 3 },
    setNotificationChannelAsync: async id => { calls.push('channel:' + id); },
    getPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
    requestPermissionsAsync: async () => {
      assert(calls.includes('channel:broadcasts'), 'Android 13+ needs a notification channel before the permission prompt');
      calls.push('permission'); return { granted: true };
    },
  };
  const api = load(path.resolve('src/utils/favoriteNotifications.ts'), {
    '@react-native-async-storage/async-storage': {},
    'react-native': { Platform: { OS: 'android' } }, 'expo-notifications': notifications,
    './webNotifications': {}, './scheduleHelpers': {},
  });
  assert.equal(await api.requestNotificationPermissions(), true);
  assert.deepEqual(calls, ['channel:broadcasts', 'permission']);
});
function optInScenario(initial = {}) {
  const storage = new Map(Object.entries(initial));
  const start = () => load(path.resolve('src/utils/notification-opt-in.ts'), {
    '@react-native-async-storage/async-storage': {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
    },
    './favoriteNotifications': { NOTIFICATIONS_ENABLED_KEY: '@uletay_notifications_enabled' },
  });
  return { start, storage };
}
const idlePrompt = { enabled: false, busy: false, permission: 'undetermined', favoriteType: null, launchPromptReady: true };

await check('first launch stays quiet until an actual favorite addition', async () => {
  const s = optInScenario();
  const session = await s.start().getNotificationOptInSession();
  assert.equal(session.offer(idlePrompt), null);
  assert.equal(session.offer({ ...idlePrompt, favoriteType: 'performance' }), 'performance');
  assert.equal(session.offer({ ...idlePrompt, favoriteType: 'autograph' }), null, 'Only one offer per session');
  const nextLaunch = await s.start().getNotificationOptInSession();
  assert.equal(nextLaunch.offer(idlePrompt), null, 'Later, dismissing or denying must not cause another automatic offer');
});
await check('second cold launch offers notifications after the startup delay', async () => {
  const s = optInScenario();
  await s.start().getNotificationOptInSession();
  const session = await s.start().getNotificationOptInSession();
  assert.equal(session.offer({ ...idlePrompt, launchPromptReady: false }), null);
  assert.equal(session.offer(idlePrompt), 'second-launch');
});
await check('provider remounts do not count as another launch', async () => {
  const s = optInScenario();
  const api = s.start();
  const [first, remount] = await Promise.all([api.getNotificationOptInSession(), api.getNotificationOptInSession()]);
  assert.equal(first, remount);
  assert.equal(remount.offer(idlePrompt), null);
  assert.equal(s.storage.get('@uletay_notification_launch_count'), '1');
});
await check('a favorite addition takes priority over the second-launch offer', async () => {
  for (const [favoriteType, expected] of [['performance', 'performance'], ['autograph', 'autograph'], ['artist', 'favorite'], ['food', 'favorite']]) {
    const session = await optInScenario({ '@uletay_notification_launch_count': '1' }).start().getNotificationOptInSession();
    assert.equal(session.offer({ ...idlePrompt, favoriteType }), expected);
  }
});
await check('existing settings and previous offers suppress automatic prompts', async () => {
  for (const initial of [
    { '@uletay_notifications_enabled': '0' },
    { '@uletay_notifications_enabled': '1' },
    { '@uletay_notification_prompt_shown': '1' },
  ]) {
    const session = await optInScenario({ ...initial, '@uletay_notification_launch_count': '1' }).start().getNotificationOptInSession();
    assert.equal(session.offer({ ...idlePrompt, favoriteType: 'performance' }), null);
  }
});
await check('blocked and unsupported permission never trigger an automatic offer', async () => {
  const session = await optInScenario({ '@uletay_notification_launch_count': '1' }).start().getNotificationOptInSession();
  for (const permission of ['denied', 'unsupported', 'in-app-only']) {
    assert.equal(session.offer({ ...idlePrompt, permission, favoriteType: 'performance' }), null);
  }
  assert.equal(session.offer({ ...idlePrompt, permission: 'granted' }), 'second-launch', 'OS permission alone still requires the in-app opt-in');
});
await check('pending permission work defers an offer and manual enabling suppresses it', async () => {
  const session = await optInScenario({ '@uletay_notification_launch_count': '1' }).start().getNotificationOptInSession();
  assert.equal(session.offer({ ...idlePrompt, busy: true }), null);
  assert.equal(session.offer(idlePrompt), 'second-launch');
  const manual = await optInScenario().start().getNotificationOptInSession();
  assert.equal(manual.offer({ ...idlePrompt, enabled: true }), null);
  assert.equal(manual.offer({ ...idlePrompt, favoriteType: 'performance' }), null, 'Disabling again must not bring back the offer');
});
await check('corrupt launch counters start a fresh first launch', async () => {
  for (const count of ['broken', '-1', '1.5', 'Infinity']) {
    const session = await optInScenario({ '@uletay_notification_launch_count': count }).start().getNotificationOptInSession();
    assert.equal(session.offer(idlePrompt), null);
  }
});

function optInUiScenario({ permission = 'undetermined', busy = false, feedback = null } = {}) {
  const calls = [];
  let dialog;
  const api = load(path.resolve('src/components/notification-opt-in-host.tsx'), {
    react: React,
    'react-native': {
      AppState: { currentState: 'active' },
      StyleSheet: { create: value => value },
      Text: ({ children }) => React.createElement('span', null, children),
    },
    '../context/FavoritesContext': { useFavorites: () => ({ lastAddedFavorite: null, isReady: true, hideAddedToast() {} }) },
    '../context/NotificationSettingsContext': { useNotificationSettings: () => ({
      enabled: false, ready: true, permission, busy, feedback,
      enableNotifications: async (...args) => {
        assert.equal(args.length, 0);
        calls.push('enable');
        return false;
      },
    }) },
    '../theme/colors': { colors: {} },
    '../theme/typography': { typography: {} },
    '../utils/notification-opt-in': {},
    './LiquidDialog': { LiquidDialog: props => { dialog = props; return React.createElement(React.Fragment, null, props.children); } },
  });
  const markup = renderToStaticMarkup(React.createElement(api.NotificationOptInHost));
  return { calls, dialog, markup };
}
await check('the native notification invitation asks only after tapping Enable', async () => {
  const s = optInUiScenario();
  assert.equal(s.calls.length, 0, 'Rendering the invitation must never request OS permission');
  s.dialog.actions[0].onPress();
  assert.deepEqual(s.calls, ['enable']);
  await flush();
});
await check('a failed permission request remains explainable and dismissible', async () => {
  const s = optInUiScenario({ permission: 'denied', feedback: 'Разрешите уведомления в настройках устройства.' });
  assert(s.markup.includes('Разрешите уведомления в настройках устройства.'));
  assert.equal(s.dialog.actions[0].disabled, true);
  assert.equal(s.dialog.actions[1].label, 'Позже');
  assert.equal(s.dialog.actions[1].disabled, false);
  s.dialog.actions[1].onPress();
  assert.equal(s.calls.length, 0);
});
await check('a pending Enable action cannot request permission twice', async () => {
  const s = optInUiScenario({ busy: true });
  assert.equal(s.dialog.actions[0].disabled, true);
  s.dialog.actions[0].onPress();
  assert.equal(s.calls.length, 0);
});
await check('shared favorites schedule one reminder per show, preserving time in event IDs', async () => {
  const api = load(path.resolve('src/utils/favoriteNotifications.ts'), {
    '@react-native-async-storage/async-storage': {},
    'react-native': { Platform: { OS: 'web' } },
    './webNotifications': {}, './scheduleHelpers': {},
  });
  const event = { id: 'ren-tv-2027-07-09-18:30-artist', artist: 'Artist', startTime: '18:30', date: '2027-07-09' };
  const favorites = ['artist:artist', 'perf:' + event.id];
  const reminders = api.getFavoriteEventsForReminders(favorites, { schedule: [event], autographs: [event] });
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].notificationId, 'fav-performance-' + event.id);
});
await check('web visitors never enter the system permission flow', async () => {
  const api = load(path.resolve('src/utils/favoriteNotifications.ts'), {
    '@react-native-async-storage/async-storage': {},
    'react-native': { Platform: { OS: 'web' } },
    './webNotifications': {}, './scheduleHelpers': {},
  });
  assert.equal(await api.requestNotificationPermissions(), false);
  assert.doesNotMatch(fs.readFileSync('src/utils/favoriteNotifications.ts','utf8'), /Notification\.requestPermission\s*\(/);
});
await check('favorite updates after a browser permission reset do not try resubscribing', async () => {
  for (const permission of ['default', 'denied']) {
    const api = load(path.resolve('src/utils/remotePushNotifications.ts'), {
      '@react-native-async-storage/async-storage': {},
      'expo-constants': {}, 'expo-notifications': {},
      'react-native': { Platform: { OS: 'web' } },
      '../api/apiFetch': { apiFetch: () => assert.fail('unexpected web push registration') },
      './notificationChannels': {}, './rustorePushNotifications': {},
    }, { Notification: { permission }, window: { PushManager: {} }, navigator: { serviceWorker: {} } });
    await api.syncRemotePushSubscription();
    await api.syncWebPushFavorites(['show:1']);
  }
});
await check('the browser offers platform stores and preserves unsubscribe for existing users', async () => {
  let enabled = false, disabled = false;
  const stores = ['App Store', 'Google Play', 'RuStore'].map(name=>({name, href:'https://example.org/'+encodeURIComponent(name),image:'/'+name+'.svg'}));
  const card = load(path.resolve('src/components/FavoriteNotificationsCard.web.tsx'), {
    react: React,
    '../constants/appDownload': { APP_STORES: stores },
    '../context/NotificationSettingsContext': { useNotificationSettings: ()=>({
      enabled, disableNotifications: ()=>{disabled=true;},
    }) },
    '../utils/webAnalytics': { trackWebEvent(){} },
    './FestivalIcon.web': { FestivalIcon: ()=>null },
  });
  const names = (userAgent,platform='',maxTouchPoints=0)=>[...card.storesForDevice({userAgent,platform,maxTouchPoints})].map(s=>s.name);
  assert.deepEqual(names('Android'), ['Google Play','RuStore']);
  assert.deepEqual(names('iPhone'), ['App Store']);
  assert.deepEqual(names('Safari', 'MacIntel', 5), ['App Store']);
  assert.deepEqual(names('Windows'), ['App Store','Google Play','RuStore']);
  const markup = renderToStaticMarkup(React.createElement(card.FavoriteNotificationsCard));
  assert.equal((markup.match(/<a /g)||[]).length, 3);
  assert.doesNotMatch(markup,/Включить|push-подписки/);
  enabled = true;
  const current = card.FavoriteNotificationsCard();
  assert.match(renderToStaticMarkup(current),/Отключить/);
  current.props.children.find(child=>child?.type==='button').props.onClick();
  assert.equal(disabled,true);
});
if (failures.length) process.exitCode = 1;
