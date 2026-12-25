// Shared DOM bridge. Next and Expo each own their React runtime and iframe.
type Frame = { readonly current: HTMLIFrameElement | null };
type Message = { type: string; [key: string]: unknown };
let cachedDocument: Promise<string> | undefined;

async function fetchDocument() {
  // The request may outlive the first screen mount or start before any iframe.
  const controller = new AbortController();
  const deadline = window.setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch('/venue-scene.html', {
      credentials: 'same-origin', redirect: 'error', signal: controller.signal,
    });
    if (!response.ok) throw new Error('Map asset unavailable');
    const html = await response.text();
    if (!html.includes('id="field"') || !html.includes('id="labels"')) throw new Error('Invalid map asset');
    return html;
  } finally {
    clearTimeout(deadline);
  }
}

function readDocument() {
  if (!cachedDocument) {
    const request = fetchDocument();
    cachedDocument = request;
    // Early failures must not poison a later visit or become unhandled rejections.
    void request.catch(() => { if (cachedDocument === request) cachedDocument = undefined; });
  }
  return cachedDocument;
}

export function preloadVenueDocument() {
  if (typeof window !== 'undefined') readDocument();
}

export function postToVenue(frame: Frame, message: Message) {
  // A scripts-only sandbox has an opaque origin. Address that window alone.
  frame.current?.contentWindow?.postMessage(message, '*');
}

export function loadVenueFrame(
  frame: Frame,
  onDocument: (source: string) => void,
  onMessage: (message: Message) => void,
  onError: () => void,
) {
  const source = readDocument();
  let active = true;
  const deadline = window.setTimeout(fail, 25000);
  function fail() {
    if (!active) return;
    active = false;
    if (cachedDocument === source) cachedDocument = undefined;
    clearTimeout(deadline);
    onError();
  }
  function receive(event: MessageEvent) {
    if (!active || !event.source || event.source !== frame.current?.contentWindow ||
        event.origin !== 'null' || typeof event.data?.type !== 'string') return;
    if (event.data.type === 'ready' || event.data.type === 'error') clearTimeout(deadline);
    if (event.data.type === 'error' && cachedDocument === source) cachedDocument = undefined;
    onMessage(event.data);
  }
  window.addEventListener('message', receive);
  void source.then(html => { if (active) onDocument(html); }).catch(fail);
  return () => {
    active = false;
    clearTimeout(deadline);
    window.removeEventListener('message', receive);
  };
}
