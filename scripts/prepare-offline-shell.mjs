import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve(process.env.DIST_DIR ?? 'dist');
const extensions = /\.(?:js|mjs|cjs|css|ttf|woff2?|pbf|png|svg|webp|ico)$/i;
async function filesUnder(directory) {
  const entries = await readdir(path.join(dist, directory), { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const relative = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(relative) : extensions.test(entry.name) ? [relative] : [];
  }))).flat();
}

// Include lazy screen chunks so a previously unopened section can open offline.
// Festival photos/videos are cached on use, not bulk-downloaded with the shell.
const assets = (await Promise.all(
  ['_expo', 'assets', 'fonts'].map(filesUnder),
)).flat();
for (const entry of await readdir(dist, { withFileTypes: true })) {
  if (entry.isFile() && (entry.name === 'venue-scene.html' || /\.(?:png|svg|webp|ico)$/.test(entry.name))) assets.push(entry.name);
}
// Quiz imagery is optional and cached on demand by the worker. Keep every
// route chunk, the program and all map assets available on the first install.
const essential = assets.filter(asset => !/quiz.*\.(?:png|webp)$/i.test(asset)
  && !/Ionicons.*\.ttf$/i.test(asset) && asset !== 'festival-mark.png');
essential.sort();
const hash = createHash('sha256');
hash.update(await readFile(path.join(dist, 'index.html')));
let sceneIntegrity;
for (const asset of essential) {
  const contents = await readFile(path.join(dist, asset));
  hash.update(asset).update(contents);
  if (asset === 'venue-scene.html') sceneIntegrity = 'sha256-' + createHash('sha256').update(contents).digest('base64');
}
if (!sceneIntegrity) throw new Error('Offline shell requires venue-scene.html');
const workerPath = path.join(dist, 'sw.js');
const source = await readFile(workerPath, 'utf8');
hash.update(source);
const worker = source
  .replace("const VENUE_INTEGRITY = '';", `const VENUE_INTEGRITY = '${sceneIntegrity}';`)
  .replace("const CACHE_VERSION = 'v9';", `const CACHE_VERSION = 'v9-${hash.digest('hex').slice(0, 12)}';`)
  .replace('const PRECACHE_ASSETS = [];', `const PRECACHE_ASSETS = ${JSON.stringify(essential.map((asset) => '/' + asset))};`);
await writeFile(workerPath, worker);
console.log(`Offline shell: ${essential.length} scripts, fonts and UI assets prepared.`);
