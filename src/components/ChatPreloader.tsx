import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { chatStore } from '../api/chatStore';
import { API_BASE_URL } from '../config/api';
import { loadChatBlockedUsers } from '../api/chatBlockedUsers';

// One connection/polling loop for the whole application, independent of routes.
export function ChatPreloader() {
  useEffect(() => {
    if (Platform.OS !== 'web') void loadChatBlockedUsers();
    let disposed = false, stream: EventSource | null = null, live = false;
    let retry: ReturnType<typeof setTimeout> | undefined, lastPoll = 0;
    const active = () => Platform.OS === 'web' ? !document.hidden : AppState.currentState == null || AppState.currentState === 'active';
    const poll = (force = false) => {
      if (disposed || !active()) return;
      if (!force && live && Date.now() - lastPoll < 20_000) return;
      lastPoll = Date.now();
      void chatStore.refresh(force);
    };
    const close = () => { if (retry) clearTimeout(retry); retry = undefined; stream?.close(); stream = null; live = false; };
    const connect = () => {
      if (disposed || !active() || stream || Platform.OS !== 'web' || typeof EventSource === 'undefined') return;
      const connection = new EventSource(`${API_BASE_URL}/chat/events`); stream = connection;
      connection.onopen = () => { if (stream === connection) { live = true; poll(true); } };
      connection.addEventListener('chat', event => {
        if (disposed || stream !== connection) return;
        try {
          const value = JSON.parse((event as MessageEvent).data);
          if (value.type === 'removed') chatStore.remove(value.id);
          else if (value.type === 'message') chatStore.ingest(value.message);
        } catch { /* The next poll recovers interrupted or malformed events. */ }
      });
      connection.onerror = () => { if (stream !== connection) return; close(); poll(true); retry = setTimeout(connect, 30_000); };
    };
    const wake = () => { if (active()) { poll(true); connect(); } else close(); };
    wake();
    const timer = setInterval(() => { poll(); }, 4000);
    const moduleTimer = setTimeout(() => { void import('../screens/ChatScreen').catch(() => undefined); }, 300);
    const subscription = AppState.addEventListener('change', wake);
    if (Platform.OS === 'web') { document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); }
    return () => {
      disposed = true; clearInterval(timer); clearTimeout(moduleTimer); close(); subscription.remove();
      if (Platform.OS === 'web') { document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); }
    };
  }, []);
  return null;
}
