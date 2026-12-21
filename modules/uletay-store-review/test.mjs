import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const script = ts.transpileModule(read('./index.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function request({ os = 'android', state = 'active', projectId = 'configured', native }) {
  const lookups = [];
  const imports = {
    'react-native': { AppState: { currentState: state }, Platform: { OS: os } },
    'expo-constants': {
      __esModule: true,
      default: { expoConfig: { extra: { rustorePushProjectId: projectId } } },
    },
    'expo-modules-core': {
      requireOptionalNativeModule(name) {
        lookups.push(name);
        return native;
      },
    },
  };
  const exports = {};
  runInNewContext(script, { exports, require: name => imports[name] });
  return { result: await exports.requestRuStoreReview(), lookups };
}

for (const args of [
  { os: 'ios' }, { os: 'web' }, { projectId: null }, { projectId: ' ' },
  { state: 'background' }, { state: 'inactive' },
]) {
  assert.deepEqual(await request(args), { result: false, lookups: [] });
}

for (const native of [
  null, {}, { requestReview: () => false }, { requestReview: () => 5 },
  { requestReview: () => { throw Error('No foreground activity'); } },
  { requestReview: () => Promise.reject(Error('Store unavailable')) },
]) {
  assert.deepEqual(await request({ native }), { result: false, lookups: ['UletayStoreReview'] });
}

let calls = 0;
const native = { requestReview: async () => { calls += 1; return true; } };
assert.deepEqual(await request({ native }), { result: true, lookups: ['UletayStoreReview'] });
assert.equal(calls, 1);

const config = JSON.parse(read('./expo-module.config.json'));
assert.deepEqual(config.platforms, ['android']);
const gradle = read('./android/build.gradle');
assert.match(gradle, /isRuStore = System.getenv\('RUSTORE_BUILD'\) == '1'/);
assert.match(gradle, /isRuStore \? 'src\/rustore\/java' : 'src\/play\/java'/);
assert.match(gradle, /if \(isRuStore\) \{[\s\S]*implementation 'ru\.rustore\.sdk:review:8\.0\.0'/);
const modulePath = config.android.modules[0].replaceAll('.', '/') + '.kt';
assert.doesNotMatch(read('./android/src/play/java/' + modulePath), /ru\.rustore\.sdk/);
assert.match(read('./android/src/rustore/java/' + modulePath), /AsyncFunction\("requestReview"\)/);
console.log('PASS RuStore review bridge, legacy client fallback and Android build isolation');
