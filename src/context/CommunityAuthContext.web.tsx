import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetchJson } from '../api/apiFetch';
import type { CommunitySession } from './CommunityAuthContext';
import { setRemotePushChatSession } from '../utils/remotePushNotifications';
import { artistWishesStore } from '../api/artistWishesStore';
import { foodReviewsStore } from '../api/foodReviewsStore';

type WebAuth = {
  session: CommunitySession | null;
  refresh: () => Promise<void>;
  clear: () => void;
};
const Context = createContext<WebAuth | null>(null);

export function useWebCommunityAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing CommunityAuthProvider');
  return value;
}

export function CommunityAuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<CommunitySession | null>(null);
  const bearer = useRef<string | null>(null);
  const pending = useRef<{ controller: AbortController; request: Promise<void> } | null>(null);

  const publish = useCallback((account: CommunitySession | null) => {
    bearer.current = account?.bearer ?? null;
    setSession(account);
    artistWishesStore.setSession(account);
    foodReviewsStore.setSession(account);
    void setRemotePushChatSession(account).catch(() => {});
  }, []);

  const clear = useCallback(() => {
    // An older pending request must never sign a user back in after logout.
    pending.current?.controller.abort();
    pending.current = null;
    publish(null);
  }, [publish]);

  const refresh = useCallback(() => {
    if (pending.current) return pending.current.request;
    const controller = new AbortController();
    const request = apiFetchJson('/chat/session', {
      credentials: 'include', signal: controller.signal,
      headers: { Accept: 'application/json', ...(bearer.current ? { Authorization: `Bearer ${bearer.current}` } : {}) },
    }).then(({ response, payload }) => {
      if (controller.signal.aborted) return;
      if (!response.ok || !payload || typeof payload !== 'object' || !('user' in payload)) {
        if (response.status === 401 || response.status === 403) publish(null);
        throw new Error('Не удалось обновить сессию. Попробуйте ещё раз.');
      }
      publish(payload as CommunitySession);
    }).catch(error => {
      if (!controller.signal.aborted) throw error;
    }).finally(() => {
      if (pending.current?.controller === controller) pending.current = null;
    });
    pending.current = { controller, request };
    return request;
  }, [publish]);

  useEffect(() => {
    const wake = () => { if (!document.hidden) void refresh().catch(() => {}); };
    wake();
    const timer = setInterval(wake, 20 * 60 * 1000);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      pending.current?.controller.abort();
      pending.current = null;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [refresh]);
  const value = useMemo(() => ({ session, refresh, clear }), [session, refresh, clear]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
