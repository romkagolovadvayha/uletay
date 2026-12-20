import { useEffect, useState, type RefObject } from 'react';

type Connection = EventTarget & { effectiveType?: string; saveData?: boolean; downlink?: number };

export function useHeroVideo(focused: boolean, videoRef: RefObject<HTMLVideoElement | null>) {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!focused || failed) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const network = (navigator as Navigator & { connection?: Connection }).connection;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      const slow = network?.saveData || (network?.effectiveType && network.effectiveType !== '4g')
        || (network?.downlink !== undefined && network.downlink < 2);
      if (media.matches || slow) { setEnabled(false); return; }
      if (document.hidden) return;
      // Paint the poster before attempting playback, independently of the API.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => { if (!document.hidden) setEnabled(true); });
      });
    };
    update();
    media.addEventListener('change', update);
    network?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener('change', update);
      network?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [focused, failed]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !focused || !enabled || failed) return;
    let active = true;
    let visible = false;
    const update = () => {
      if (!active) return;
      if (document.hidden || !visible) { element.pause(); return; }
      element.muted = true;
      void element.play().catch((error: unknown) => {
        if (!active || !visible || document.hidden ||
          (error instanceof DOMException && error.name === 'AbortError')) return;
        // Browser autoplay / power-saving restrictions leave the poster visible.
        setFailed(true);
      });
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null :
      new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; update(); });
    if (observer) observer.observe(element);
    else { visible = true; update(); }
    document.addEventListener('visibilitychange', update);
    return () => {
      active = false;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
      element.pause();
    };
  }, [enabled, failed, focused, videoRef]);

  return { enabled, failed, onError: () => setFailed(true) };
}
