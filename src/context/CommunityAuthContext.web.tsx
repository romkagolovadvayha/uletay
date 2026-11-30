import React, { useEffect } from 'react';
import { apiFetch } from '../api/apiFetch';
import { setRemotePushChatSession } from '../utils/remotePushNotifications';
import { artistWishesStore, type WishSession } from '../api/artistWishesStore';
import { foodReviewsStore } from '../api/foodReviewsStore';

export function CommunityAuthProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let active = true;
    let running = false;
    const refresh = async () => {
      if (running || document.hidden) return;
      running = true;
      try {
        const response = await apiFetch('/chat/session', { credentials: 'include', headers: { Accept: 'application/json' } });
        if (response.ok && active) { const account = await response.json() as WishSession; artistWishesStore.setSession(account); foodReviewsStore.setSession(account); await setRemotePushChatSession(account); }
      } catch { /* Retry when the browser becomes visible or reconnects. */ }
      finally { running = false; }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 20 * 60 * 1000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('online', refresh); };
  }, []);
  return <>{children}</>;
}
