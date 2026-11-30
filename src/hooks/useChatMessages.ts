import { useEffect, useSyncExternalStore } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { chatStore } from '../api/chatStore';

export function useChatMessages() {
  const focused = useIsFocused();
  const state = useSyncExternalStore(chatStore.subscribe, chatStore.getSnapshot, chatStore.getSnapshot);
  useEffect(() => {
    if (!focused) return;
    const stop = chatStore.watch();
    void chatStore.refresh();
    return stop;
  }, [focused]);
  return { ...state, focused };
}
