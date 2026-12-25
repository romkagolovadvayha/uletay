import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

// The local asset ships in the application bundle, including on a cold offline launch.
async function readDocument() {
  const asset = Asset.fromModule(require('../../../public/venue-scene.html'));
  const file = await asset.downloadAsync();
  if (!file.localUri) throw Error('Missing venue');
  const html = await new File(file.localUri).text();
  if (!html.includes('id="field"') || !html.includes('id="labels"')) throw Error('Invalid venue');
  return html;
}

let pending: Promise<string> | undefined;

export function preloadVenueDocument() {
  if (pending) return;
  const request = readDocument();
  pending = request;
  void request.catch(() => { if (pending === request) pending = undefined; });
}

export async function loadVenueDocument() {
  const request = pending ??= readDocument();
  try {
    return await request;
  } finally {
    // The mounted WebView keeps its own source for recovery. Manual retries read afresh.
    if (pending === request) pending = undefined;
  }
}
