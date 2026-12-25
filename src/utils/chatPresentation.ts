import type { ChatMessage } from '../api/chatStore';
import { visibleChatMessages } from '../../shared/chat-safety';

export function chatFeed(messages: ChatMessage[], blocked: number[] | null) {
  // Keep the store's chronological order here. The inverted native list
  // reverses its own copy after we have determined the read cursor.
  const visible = blocked ? visibleChatMessages(messages, blocked) : [];
  const allHidden = !visible.length && !!blocked?.length && messages.some((message) => !message.deleted);
  let latestVisible = 0;
  for (let i = visible.length - 1; i >= 0; i--) {
    if (!visible[i].example) {
      latestVisible = visible[i].id;
      break;
    }
  }
  return { visible, allHidden, latestVisible };
}

export function chatAvatarSprite(src: string | null) {
  const match = src?.match(/^(\/chat-preview\/avatars-v1\.webp)#avatar=(\d+)$/);
  if (!match) return null;
  const index = Number(match[2]);
  if (index >= 25) return null;
  return { src: match[1], column: index % 5, row: Math.floor(index / 5) };
}

export function chatDateLabel(value: string, previous: string | undefined, showYesterday = false) {
  const date = new Date(value);
  if (previous !== undefined && new Date(previous).toDateString() === date.toDateString()) return undefined;
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Сегодня';
  if (showYesterday) {
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return 'Вчера';
  }
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}),
  });
}

export function chatTime(value: string) {
  return new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
