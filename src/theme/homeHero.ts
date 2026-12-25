import { formatFestivalDateRange } from '../utils/festivalContent';

/** Shared visual measurements for the native and web home hero. */
export const homeHero = {
  minHeight: 560,
  mobileBreakpoint: 768,
  temperature: { small: 28, mobile: 34, desktop: 36, lineHeight: 1.05, letterSpacing: -0.06, weight: '700' },
  eyebrow: { size: 16, lineHeight: 24, letterSpacing: 1.44, weight: '700' },
  copy: { top: 12, horizontal: 20, bottom: 30, desktopTop: 20, desktopHorizontal: 28, desktopBottom: 34 },
  title: { top: 10, min: 44, mobileMax: 64, max: 110, widthRatio: .164, lineHeight: 1.02, letterSpacing: -.025 },
  countdown: { top: 24, maxWidth: 440, titleLineHeight: 19, titleBottom: 8, valueSize: 43, valueLineHeight: 49, labelLineHeight: 15 },
  action: { top: 20, height: 50, labelSize: 16, labelLineHeight: 24 },
  textShadow: { textShadowColor: 'rgba(0,0,0,.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 14 },
  overlay: ['rgba(15,6,12,.65)', 'rgba(15,6,12,.32)', 'rgba(29,8,20,.72)'],
} as const;

export function getHomeTemperatureStyle(width: number) {
  const { small, mobile, desktop, lineHeight, letterSpacing } = homeHero.temperature;
  const fontSize = width < 360 ? small : width < homeHero.mobileBreakpoint ? mobile : desktop;
  return { fontSize, lineHeight: fontSize * lineHeight, letterSpacing: fontSize * letterSpacing };
}

export function getHomeHeroTitleSize(width: number, viewportWidth = width) {
  const mobile = viewportWidth < homeHero.mobileBreakpoint;
  const contentWidth = mobile ? width : width - homeHero.copy.desktopHorizontal * 2;
  return Math.max(homeHero.title.min, Math.min(mobile ? homeHero.title.mobileMax : homeHero.title.max, contentWidth * homeHero.title.widthRatio));
}

export function getHomeHeroEyebrow(festival: { locationShort: string; year: number; startDate?: string; endDate?: string }) {
  const { startDate, endDate } = festival;
  const when = startDate && endDate ? formatFestivalDateRange({ startDate, endDate }) : festival.year;
  return `${festival.locationShort} · ${when}`;
}

/** Fixed-height native list headers must also leave room for safe areas. */
export function getHomeHeroMinHeight(titleSize: number, mobile: boolean, topInset: number, bottomInset: number, navHeight: number) {
  const { copy, eyebrow, title, countdown, action } = homeHero;
  const top = mobile ? 76 : 82;
  return Math.max(homeHero.minHeight, Math.ceil(top + topInset + (mobile ? copy.top : copy.desktopTop) + eyebrow.lineHeight * 2 + title.top + titleSize * title.lineHeight * 2 + countdown.top + countdown.titleLineHeight + countdown.titleBottom + countdown.valueLineHeight + countdown.labelLineHeight + action.top + action.height + (mobile ? copy.bottom : copy.desktopBottom) + navHeight + bottomInset));
}

export function getHomeFeaturedLayout(viewportWidth: number, pageWidth: number, mobile: boolean) {
  const columns = mobile || viewportWidth <= 1100 ? 2 : 3;
  const gap = mobile ? 12 : viewportWidth <= 1100 ? 14 : 18;
  const innerWidth = Math.min(pageWidth, 1220), padding = mobile ? 16 : 28;
  return { columns, gap, inset: (pageWidth - innerWidth) / 2 + padding, cardWidth: (innerWidth - padding * 2 - gap * (columns - 1)) / columns };
}
