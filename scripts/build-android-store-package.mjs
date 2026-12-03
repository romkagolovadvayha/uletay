import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function extractVkConfig(manifest) {
  const values = new Map([...manifest.matchAll(/E: meta-data\b([\s\S]*?)(?=\n\s*E:|$)/g)].map(match => {
    const name = match[1].match(/android:name\([^)]*\)="([^"]*)"/)?.[1];
    const stringValue = match[1].match(/android:value\([^)]*\)="([^"]*)"/)?.[1];
    const integerValue = match[1].match(/android:value\([^)]*\)=\(type 0x10\)(0x[0-9a-f]+)/i)?.[1];
    const value = stringValue ?? (integerValue ? String(Number(integerValue)) : undefined);
    return [name, value];
  }));
  const clientId = values.get('VKIDClientID');
  const clientSecret = values.get('VKIDClientSecret');
  assert.equal(clientId, '54911793', 'Unexpected native VK app');
  assert(clientSecret && clientSecret.length >= 8, 'Reference APK has no native VK configuration');
  return { clientId, clientSecret };
}

async function main() {
  assert(process.env.GITHUB_ACTIONS === 'true', 'Run this unsigned build through GitHub Actions');
  const store = process.env.ANDROID_STORE;
  assert(['play', 'rustore'].includes(store));
  const code = Number(process.env.ANDROID_VERSION_CODE);
  assert(Number.isSafeInteger(code) && code > 0, 'Invalid Android version code');
  const app = JSON.parse(await fs.readFile('app.json', 'utf8'));
  assert.equal(app.expo.version, process.env.RELEASE_VERSION, 'Release version must match the checked-out source');
  const url = new URL(process.env.REFERENCE_APK_URL);
  assert.equal(url.origin, 'https://expo.dev');
  assert(url.pathname.startsWith('/artifacts/eas/') && url.pathname.endsWith('.apk'));
  const expectedHash = process.env.REFERENCE_APK_SHA256;
  assert(/^[a-f0-9]{64}$/.test(expectedHash), 'Reference APK SHA-256 is required');
  const dir = path.resolve('tmp/android-store-package');
  await fs.mkdir(dir, { recursive: true });
  const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
  assert(response.ok, `Reference APK download failed: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedHash, 'Reference APK hash mismatch');
  const reference = path.join(dir, 'reference.apk');
  await fs.writeFile(reference, bytes);
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  assert(sdk, 'Android SDK is required');
  const aapt = path.join(sdk, 'build-tools/36.0.0/aapt');
  const manifest = execFileSync(aapt, ['dump', 'xmltree', reference, 'AndroidManifest.xml'], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  const vk = extractVkConfig(manifest);
  // This is mobile SDK configuration already embedded in the published APK.
  // Signing keys and store API credentials never enter this workflow.
  console.log(`::add-mask::${vk.clientSecret}`);
  process.env.VK_NATIVE_APP_ID = vk.clientId;
  process.env.VK_NATIVE_CLIENT_SECRET = vk.clientSecret;
  app.expo.android.versionCode = code;
  await fs.writeFile('app.json', JSON.stringify(app, null, 2) + '\n');
  const run = (command, args, options = {}) => {
    const result = spawnSync(command, args, { stdio: 'inherit', env: process.env, ...options });
    assert.equal(result.status, 0, `Android release step failed: ${command}`);
  };
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install']);
  const gradleFile = 'android/app/build.gradle';
  const gradle = await fs.readFile(gradleFile, 'utf8');
  const unsigned = gradle.replace(/(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/, '$1');
  assert.notEqual(unsigned, gradle, 'Review the generated release signing configuration');
  await fs.writeFile(gradleFile, unsigned);
  await fs.chmod('android/gradlew', 0o755);
  run('./gradlew', [store === 'play' ? ':app:bundleRelease' : ':app:assembleRelease', '--no-daemon', '--max-workers=2', '-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g'], { cwd: 'android' });
  const artifact = store === 'play'
    ? 'android/app/build/outputs/bundle/release/app-release.aab'
    : 'android/app/build/outputs/apk/release/app-release-unsigned.apk';
  const packageBytes = await fs.readFile(artifact);
  const provenance = {
    sourceCommit: process.env.GITHUB_SHA, runId: process.env.GITHUB_RUN_ID,
    version: app.expo.version, code, store, artifact,
    sha256: createHash('sha256').update(packageBytes).digest('hex'),
    referenceApkSha256: expectedHash, nativeVkConfigured: true, unsigned: true,
  };
  await fs.writeFile(path.join(dir, 'provenance.json'), JSON.stringify(provenance, null, 2));
  console.log(JSON.stringify(provenance));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
