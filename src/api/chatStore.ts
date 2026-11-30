import { apiFetch } from './apiFetch';

export type ChatMessage = { example?: boolean; id: number; userId: number; name: string; avatar: string | null; text: string; deleted: boolean; createdAt: string; reply: { id: number; userId?: number; name: string; text: string } | null };
type ChatPage = { messages: ChatMessage[]; hasMore: boolean; removed?: number[] };
type ChatSnapshot = { messages: ChatMessage[]; loaded: boolean; loading: boolean; loadingOlder: boolean; hasMore: boolean; error: string };
type Dependencies = { request: typeof apiFetch; now: () => number };
const validMessage = (value: ChatMessage) => value && Number.isSafeInteger(value.id) && value.id > 0 && Number.isSafeInteger(value.userId) && typeof value.name === 'string' && (value.avatar === null || typeof value.avatar === 'string') && typeof value.text === 'string' && typeof value.deleted === 'boolean' && typeof value.createdAt === 'string' && (value.reply === null || (value.reply && Number.isSafeInteger(value.reply.id) && typeof value.reply.name === 'string' && typeof value.reply.text === 'string'));

// Public messages live in memory across routes. Drafts, sessions and blocked users
// stay in their existing separate stores; message bodies are never saved to disk.
export function createChatStore({ request, now }: Dependencies) {
  let state: ChatSnapshot = { messages: [], loaded: false, loading: true, loadingOlder: false, hasMore: false, error: '' };
  const listeners = new Set<() => void>(), deleted = new Set<number>();
  let cursor = 0, fetchedAt = 0, generation = 0, viewers = 0, historyVersion = 0;
  let refreshing: Promise<void> | null = null, olderRequest: Promise<void> | null = null;
  const publish = (patch: Partial<ChatSnapshot>) => { state = { ...state, ...patch }; listeners.forEach(listener => listener()); };
  const trim = (messages: ChatMessage[]) => {
    if (!viewers && messages.length > 200) { state = { ...state, hasMore: true }; return messages.slice(-200); }
    return messages;
  };
  const merge = (incoming: ChatMessage[], removed: number[] = [], replace = false, replaceFloor = 0) => {
    removed.filter(Number.isSafeInteger).forEach(id => deleted.add(id));
    incoming.filter(row => row.deleted).forEach(row => deleted.add(row.id));
    const latest = Math.max(0, ...incoming.map(row => row.id));
    const rows = new Map((replace ? state.messages.filter(row => row.id > Math.max(latest, replaceFloor)) : state.messages).map(row => [row.id, row]));
    incoming.forEach(row => rows.set(row.id, row));
    let changed = replace || incoming.length > 0;
    const messages = [...rows.values()].sort((a, b) => a.id - b.id).map(row => {
      const removedBody = deleted.has(row.id) && (!row.deleted || !!row.text);
      const removedReply = row.reply && deleted.has(row.reply.id) && row.reply.text !== 'Сообщение удалено';
      if (!removedBody && !removedReply) return row;
      changed = true;
      return { ...row, ...(removedBody ? { deleted: true, text: '' } : {}), reply: removedReply ? { ...row.reply!, text: 'Сообщение удалено' } : row.reply };
    });
    if (changed) publish({ messages: trim(messages) });
  };
  const read = async (path: string) => {
    const response = await request(path, { headers: { Accept: 'application/json' } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Не удалось загрузить сообщения');
    if (!Array.isArray(body.messages) || !body.messages.every(validMessage) || typeof body.hasMore !== 'boolean' || (body.removed !== undefined && (!Array.isArray(body.removed) || !body.removed.every(Number.isSafeInteger)))) throw new Error('Не удалось загрузить сообщения');
    return body as ChatPage;
  };
  const refresh = (force = false): Promise<void> => {
    if (refreshing) return refreshing;
    if (!force && state.loaded && now() - fetchedAt < 4000) return Promise.resolve();
    const epoch = generation;
    // After a long absence, replace old bodies with a fresh recent page, including
    // deletions that have already fallen outside the server's ten-minute feed.
    const recent = !state.loaded || now() - fetchedAt > 5 * 60_000;
    const replaceFloor = state.messages.at(-1)?.id || 0;
    publish({ loading: !state.loaded, error: '' });
    const task = (async () => {
      try {
        for (let pageIndex = 0; pageIndex < 20; pageIndex++) {
          const after = recent && pageIndex === 0 ? 0 : cursor;
          const page = await read(after ? `/chat/messages?after=${after}` : '/chat/messages');
          if (epoch !== generation) return;
          if (!after) state = { ...state, hasMore: page.hasMore };
          if (recent && pageIndex === 0) historyVersion++;
          merge(page.messages, page.removed, recent && pageIndex === 0, replaceFloor);
          // SSE and sent messages must not advance this cursor: an earlier HTTP
          // page may still be in flight and contain messages we have not seen.
          const next = Math.max(after, ...page.messages.map(row => row.id), 0);
          cursor = next;
          publish({ loaded: true, loading: false, error: '' });
          if (!after || !page.hasMore || next <= after) { fetchedAt = now(); break; }
        }
      } catch (error) { if (epoch === generation) publish({ loading: false, error: (error as Error).message || 'Не удалось загрузить сообщения' }); }
      finally { if (epoch === generation) refreshing = null; }
    })();
    refreshing = task;
    return task;
  };
  const loadOlder = (): Promise<void> => {
    if (olderRequest) return olderRequest;
    const first = state.messages[0]?.id;
    if (!first || !state.hasMore) return Promise.resolve();
    const epoch = generation, history = historyVersion;
    publish({ loadingOlder: true, error: '' });
    const task = (async () => {
      try {
        const page = await read(`/chat/messages?before=${first}`);
        if (epoch !== generation || history !== historyVersion) return;
        state = { ...state, hasMore: page.hasMore };
        merge(page.messages, page.removed);
      } catch (error) { if (epoch === generation) publish({ error: (error as Error).message || 'Не удалось загрузить сообщения' }); }
      finally { if (epoch === generation) { olderRequest = null; publish({ loadingOlder: false }); } }
    })();
    olderRequest = task;
    return task;
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh, loadOlder,
    ingest: (message: ChatMessage) => { if (validMessage(message)) merge([message]); },
    remove: (id: number) => { if (Number.isSafeInteger(id)) merge([], [id]); },
    watch: () => { viewers++; let watching = true; return () => { if (!watching) return; watching = false; viewers--; const messages = trim(state.messages); if (messages !== state.messages) publish({ messages }); }; },
    clear: () => { generation++; cursor = 0; fetchedAt = 0; refreshing = null; olderRequest = null; deleted.clear(); publish({ messages: [], loaded: false, loading: true, loadingOlder: false, hasMore: false, error: '' }); },
  };
}

export const chatStore = createChatStore({ request: apiFetch, now: Date.now });
