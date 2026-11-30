import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAT_BLOCKED_KEY, readBlockedUsers } from '../../shared/chat-safety';

// Warm this preference alongside public messages so a cached chat never briefly
// reveals messages from blocked participants while device storage is loading.
let cached: number[] | null = null;
let pending: Promise<number[]> | null = null;
export const getCachedChatBlockedUsers = () => cached;
export function loadChatBlockedUsers(): Promise<number[]> {
  if (cached) return Promise.resolve(cached);
  if (!pending) pending = AsyncStorage.getItem(CHAT_BLOCKED_KEY).then(value => cached ?? (cached = readBlockedUsers(value))).catch(() => cached ?? []).finally(() => { pending = null; });
  return pending;
}
export function saveChatBlockedUsers(ids: number[]) {
  cached = ids;
  return ids.length ? AsyncStorage.setItem(CHAT_BLOCKED_KEY, JSON.stringify(ids)) : AsyncStorage.removeItem(CHAT_BLOCKED_KEY);
}
