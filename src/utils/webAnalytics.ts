type AnalyticsWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  ym?: (...args: unknown[]) => void;
  uletayAnalytics?: { counter: number; entry: string; googleReady: boolean };
};

type Events = {
  app_store_click: { store: 'Google Play' | 'App Store' | 'RuStore'; placement: 'banner' | 'home' | 'settings' };
  ticket_outbound: { placement: 'rules' };
  artist_open: { artist_id: string; year?: number };
  vote_success: { year: number };
  favorite_added: { content_type: string; year?: number };
  route_started: { destination_type: 'zone' | 'poi' };
  web_vital: { metric: string; value: number; route: string; device: string };
};

const allowedParams: Record<keyof Events, readonly string[]> = {
  app_store_click: ['store', 'placement'], ticket_outbound: ['placement'], artist_open: ['artist_id', 'year'],
  vote_success: ['year'], favorite_added: ['content_type', 'year'], route_started: ['destination_type'],
  web_vital: ['metric', 'value', 'route', 'device'],
};

function send(google: unknown[], metrika: unknown[]) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const analytics = window as AnalyticsWindow;
  const counter = analytics.uletayAnalytics?.counter;
  // Analytics failures or blocked vendor scripts must never affect a mutation.
  try { analytics.gtag?.(...google); } catch {}
  try { if (counter) analytics.ym?.(counter, ...metrika); } catch {}
}

export function trackWebEvent<K extends keyof Events>(event: K, params: Events[K]) {
  if (typeof document === 'undefined') return;
  const safe = Object.fromEntries(Object.entries(params).filter(([key, value]) =>
    allowedParams[event].includes(key) && ((typeof value === 'string' && value.length <= 100) || Number.isFinite(value))));
  send(['event', event, safe], event === 'web_vital' ? ['params', { vitals: safe }] : ['reachGoal', event, safe]);
}

let previousUrl: string | null = null;

export function trackWebPageView() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const analytics = window as AnalyticsWindow;
  const state = analytics.uletayAnalytics;
  if (!state) return;
  const url = window.location.origin + window.location.pathname;
  const referer = previousUrl ?? state.entry;
  previousUrl = url;
  if (url === referer) return;

  // Entry is queued by the HTML. Enhanced measurement handles History API
  // changes once gtag loads. Only queue a manual view during that short gap.
  if (!state.googleReady) {
    try { analytics.gtag?.('event', 'page_view', { page_title: document.title, page_location: url, page_referrer: referer }); } catch {}
  }
  try { analytics.ym?.(state.counter, 'hit', url, { title: document.title, referer }); } catch {}
}

export function observeTicketClicks(ticketVendor: string) {
  if (typeof document === 'undefined') return;
  const track = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (link instanceof HTMLAnchorElement && link.href.split(/[?#]/, 1)[0] === ticketVendor) {
      trackWebEvent('ticket_outbound', { placement: 'rules' });
    }
  };
  document.addEventListener('click', track, true);
  return () => document.removeEventListener('click', track, true);
}

export function observeWebVitals() {
  if (typeof window === 'undefined' || !(window as AnalyticsWindow).uletayAnalytics) return;
  const path = window.location.pathname;
  const route = /^\/headliners\/\d{4}$/.test(path) ? 'lineup'
    : path.startsWith('/headliners/') ? 'artist'
    : path === '/' ? 'home'
    : /^\/(map|rules|schedule|chat|wishes|foodcourt)$/.test(path) ? path.slice(1) : 'other';
  const device = window.innerWidth < 768 ? 'mobile' : 'desktop';
  void import('web-vitals').then(({ onCLS, onINP, onLCP }) => {
    const report = ({ name, value }: {name: string; value: number}) =>
      trackWebEvent('web_vital', { metric: name, value: Number(value.toFixed(4)), route, device });
    onCLS(report);
    onINP(report);
    onLCP(report);
  }).catch(() => {});
}
