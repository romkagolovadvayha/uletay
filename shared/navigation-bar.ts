/** Dimensions shared by the web and real native bottom navigation. */
export const festivalNavigation = {
  height: 68,
  sidePadding: 10,
  logoSize: 44.8,
  logoCenterY: 8,
  markWidth: 28.8,
  markHeight: 30.4,
  surface: 'rgba(24,18,25,.76)',
  labelSize: 12,
} as const;
// Only the foreground of the app icon. The Home button supplies the background.
export const festivalHomeMark = {
  viewBox: '0 0 1024 1024',
  fill: '#080806',
  path: 'M279 144H506L441 340L529 309L472 534L604 245L540 267L607 144H847L578 622L517 898H293L355 618Z',
} as const;

export const festivalNavigationShadow = {
  blur: 14,
  offsetY: -2,
  opacity: 0.18,
  logoOpacity: 0.16,
  logoRadius: 8,
  logoOffsetY: 3,
} as const;
export const festivalNavigationShadowMatrix = [
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  festivalNavigationShadow.opacity,
  0,
].join(' ');
export function festivalNavigationOutline(width: number, height: number) {
  const c = width / 2;
  return `M0 0H${c - 43}C${c - 34.5} 0 ${c - 29.8} 0 ${c - 28.1} 12A28.4 28.4 0 0 0 ${c + 28.1} 12C${c + 29.8} 0 ${c + 34.5} 0 ${c + 43} 0H${width}V${height}H0Z`;
}

// Keep the brand mark centred and allow more room for the longest label.
// Native and mobile web use the same ordered actions, shapes and tap targets.
export const mobileTabs = [
  {
    name: 'HeadlinersTab',
    label: 'Артисты',
    width: 21,
    icon: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6',
  },
  {
    name: 'MapTab',
    label: 'Карта',
    width: 19,
    icon: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16m6-14v16',
  },
  { name: 'HomeTab', label: 'Главная', width: 20, icon: '' },
  {
    name: 'ScheduleTab',
    label: 'Программа',
    width: 24,
    icon: 'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m3 0h0M7 17.5h2m3 0h2',
  },
  {
    name: 'MoreTab',
    label: 'Ещё',
    width: 16,
    icon: 'M5 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM16 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM5 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2ZM16 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z',
  },
] as const;

export function mobileTabIndex(routeName: string, menuOpen = false) {
  const section = menuOpen ? 'MoreTab' : routeName === 'Autographs' ? 'ScheduleTab' : routeName;
  const index = mobileTabs.findIndex((tab) => tab.name === section);
  return index === -1 ? mobileTabs.length - 1 : index;
}

export function mobileTabCenter(index: number) {
  const before = mobileTabs.slice(0, index).reduce((sum, tab) => sum + tab.width, 0);
  return (before + mobileTabs[index].width / 2) / 100;
}
