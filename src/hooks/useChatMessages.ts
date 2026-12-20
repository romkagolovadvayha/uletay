import { useEffect, useSyncExternalStore } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { chatStore } from '../api/chatStore';
import { useChatTransport } from '../components/ChatPreloader';

export function useChatMessages() {
  const focused = useIsFocused();
  const state = useSyncExternalStore(chatStore.subscribe, chatStore.getSnapshot, chatStore.getSnapshot);
  useEffect(() => {
    if (!focused) return;
    return chatStore.watch();
  }, [focused]);
  useChatTransport(focused);
  return { ...state, focused };
}
