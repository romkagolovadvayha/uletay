import { useEffect, useState, type RefObject } from 'react';

type Connection = EventTarget & { effectiveType?: string; saveData?: boolean; downlink?: number };
function connection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}

export function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function savePreference(key: string, enabled: boolean) {
  try { localStorage.setItem(key, enabled ? '1' : '0'); } catch { /* Session-only choice. */ }
}

const VIDEO_KEY = 'uletay:hero-video';
const reducedMotion = '(prefers-reduced-motion: reduce)';

export function useHeroVideo(focused: boolean, loading: boolean, videoRef: RefObject<HTMLVideoElement | null>) {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState(() => readPreference(VIDEO_KEY));

  useEffect(() => {
    const media = window.matchMedia(reducedMotion);
    const network = connection();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      const slow = network?.saveData || (network?.effectiveType && network.effectiveType !== '4g')
        || (network?.downlink !== undefined && network.downlink < 3);
      if (media.matches || slow || choice === '0' || loading || !focused) return;
      // Mobile connections always start with a poster, including browsers with
      // no Network Information API. Never download a video on a background tab.
      if (window.matchMedia('(pointer: coarse), (max-width: 767px)').matches) return;
      timer = setTimeout(() => { if (!document.hidden) setEnabled(true); }, 2500);
    };
    const changed = () => { setEnabled(false); update(); };
    update();
    media.addEventListener('change', changed);
    network?.addEventListener?.('change', changed);
    return () => {
      clearTimeout(timer);
      media.removeEventListener('change', changed);
      network?.removeEventListener?.('change', changed);
    };
  }, [choice, focused, loading]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !enabled || failed) return;
    let active = true;
    let visible = false;
    const update = () => {
      if (!focused || document.hidden || !visible) { element.pause(); return; }
      element.muted = true;
      void element.play().catch((error: unknown) => {
        if (!active || !visible || document.hidden || !focused ||
          (error instanceof DOMException && error.name === 'AbortError')) return;
        // A blocked autoplay can be retried by an explicit user gesture.
        setEnabled(false);
      });
    };
    const observer = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; update(); });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      element.pause();
    };
  }, [enabled, failed, focused, videoRef]);

  const toggle = () => {
    savePreference(VIDEO_KEY, !enabled);
    setChoice(enabled ? '0' : '1');
    setEnabled(!enabled);
  };
  return { enabled, failed, toggle, onError: () => setFailed(true) };
}
