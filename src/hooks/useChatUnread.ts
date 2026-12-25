import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAT_BLOCKED_KEY, readBlockedUsers } from '../../shared/chat-safety';
import { chatStore } from '../api/chatStore';
import { countUnreadMessages, readChatCursor } from '../utils/chatReadCursor';

let lastCheck = 0;

// Refresh once on return, shared between the two entry points. No background
// polling or event stream. Until the first visit to chat, do not fetch it.
export function useChatUnread(focused: boolean, userId?: number) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!focused) return;
    let version = 0;
    let unsubscribe: (() => void) | undefined;
    const wake = async () => {
      const current = ++version;
      unsubscribe?.();
      const hidden =
        Platform.OS === 'web'
          ? document.hidden
          : AppState.currentState && AppState.currentState !== 'active';
      if (hidden) return;
      const [cursor, raw] = await Promise.all([
        readChatCursor(),
        AsyncStorage.getItem(CHAT_BLOCKED_KEY).catch(() => null),
      ]);
      if (current !== version || cursor === null) return;
      const blocked = new Set(readBlockedUsers(raw));
      const update = () =>
        setUnread(countUnreadMessages(chatStore.getSnapshot().messages, cursor, blocked, userId));
      unsubscribe = chatStore.subscribe(update);
      update();
      if (Date.now() - lastCheck >= 60_000) {
        lastCheck = Date.now();
        void chatStore.refresh();
      }
    };
    void wake();
    const subscription = Platform.OS === 'web' ? null : AppState.addEventListener('change', wake);
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', wake);
    return () => {
      version++;
      unsubscribe?.();
      subscription?.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', wake);
    };
  }, [focused, userId]);
  return focused ? unread : 0;
}
