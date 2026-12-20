type ChatEvent = { type:'message'; message:unknown } | { type:'removed'; id:number };
type Listener = { controller: ReadableStreamDefaultController<Uint8Array>; close: () => void };
type State = { listeners: Set<Listener>; timer: ReturnType<typeof setInterval> | null };
const globalState = globalThis as typeof globalThis & { uletayChatEvents?: State };
const state = globalState.uletayChatEvents ??= { listeners: new Set(), timer: null };
const encoder = new TextEncoder();

function broadcast(bytes: Uint8Array) {
  for (const listener of state.listeners) {
    // Never keep an unbounded queue for a disconnected or stalled browser.
    // EventSource reconnects and clients recover missed messages via their cursor.
    if ((listener.controller.desiredSize ?? 0) <= 0) {
      listener.close();
      continue;
    }
    try { listener.controller.enqueue(bytes); } catch { listener.close(); }
  }
}

export function publishChatEvent(event: ChatEvent) {
  broadcast(encoder.encode(`event: chat\ndata: ${JSON.stringify(event)}\n\n`));
}

export function chatEventStream(signal: AbortSignal) {
  let listener: Listener | undefined;
  const close = () => {
    if (!listener) return;
    signal.removeEventListener('abort', close);
    state.listeners.delete(listener);
    if (!state.listeners.size && state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    try { listener.controller.close(); } catch { /* Already cancelled by the reader. */ }
    listener = undefined;
  };
  return new ReadableStream<Uint8Array>({
    start(controller) {
      listener = { controller, close };
      if (signal.aborted) { close(); return; }
      controller.enqueue(encoder.encode('retry: 3000\n: connected\n\n'));
      state.listeners.add(listener);
      state.timer ??= setInterval(() => broadcast(encoder.encode(': keepalive\n\n')), 15_000);
      signal.addEventListener('abort', close, { once: true });
    },
    cancel: close,
  }, { highWaterMark: 64 * 1024, size: bytes => bytes.byteLength });
}
