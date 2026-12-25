import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChatMessage } from '../api/chatStore';

const KEY = 'uletay.chat.last-seen.v1';
let lastSeen: number | null = null;
let writes = Promise.resolve();

// The device only remembers the last visible message ID. Opening Home never
// advances it, and a new visitor is not shown years of unread chat history.
export async function readChatCursor() {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  const id = raw === null ? null : Number(raw);
  if (id !== null && Number.isSafeInteger(id) && id >= 0) {
    lastSeen = Math.max(lastSeen ?? 0, id);
  }
  return lastSeen;
}

export function markChatSeen(id: number) {
  if (!Number.isSafeInteger(id) || id < 0 || (lastSeen !== null && id <= lastSeen)) return;
  lastSeen = id;
  writes = writes.then(() => AsyncStorage.setItem(KEY, String(id))).catch(() => {});
}

export function countUnreadMessages(
  messages: ChatMessage[],
  cursor: number | null,
  blocked: Set<number>,
  userId?: number,
) {
  if (cursor === null) return 0;
  return messages.filter(
    (message) =>
      message.id > cursor &&
      !message.deleted &&
      !message.example &&
      message.userId !== userId &&
      !blocked.has(message.userId),
  ).length;
}
