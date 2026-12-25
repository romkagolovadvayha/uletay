import { Platform, type TextStyle } from 'react-native';

export const webFontFamily = 'FestivalSans, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const nativeFonts = {
  regular: 'FestivalSans',
  medium: 'FestivalSansMedium',
  semiBold: 'FestivalSansSemiBold',
  bold: 'FestivalSansBold',
  extraBold: 'FestivalSansExtraBold',
  black: 'FestivalSansBlack',
} as const;
export type FontKey = keyof typeof nativeFonts;
export const fonts: Record<FontKey, string> = Platform.OS === 'web'
  ? Object.fromEntries(Object.keys(nativeFonts).map(key => [key, webFontFamily])) as Record<FontKey, string>
  : nativeFonts;
const weights = { regular: '400', medium: '500', semiBold: '600', bold: '700', extraBold: '800', black: '900' } as const;

export function appFont(key: FontKey): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  // Android loads each static face under its own alias. A numeric weight there
  // would ask the system to synthesize a second, heavier version of that face.
  return { fontFamily: fonts[key], fontWeight: Platform.OS === 'android' ? 'normal' : weights[key] };
}

function text(size: number, lineHeight: number, weight: FontKey = 'regular', letterSpacing = 0): TextStyle {
  return { ...appFont(weight), fontSize: size, lineHeight, letterSpacing, textTransform: 'none' };
}

export const typography = {
  logoTagline: text(12, 16, 'semiBold', 0.4),
  logoMain: text(46, 50, 'bold', -1.2),
  logoYear: text(30, 36, 'bold', -0.5),
  logoDates: text(13, 18, 'semiBold'),
  location: text(13, 18, 'medium'),
  screenTitle: {...text(34, 40, 'bold', -0.8),fontFamily:'FestivalDisplay',...(Platform.OS==='web'?{fontStyle:'italic' as const,fontWeight:'900' as const}:{fontWeight:'normal' as const}),textTransform:'uppercase' as const},
  screenSubtitle: text(15, 20, 'medium'),
  sectionTitle: {...text(20, 26, 'semiBold', -0.3),...(Platform.OS==='web'?{}:{fontFamily:'FestivalDisplay',fontSize:26,lineHeight:30,textTransform:'uppercase' as const})},
  sectionMuted: text(13, 18, 'medium'),
  countdownTitle: text(13, 18, 'medium'),
  countdownValue: text(32, 38, 'bold', -0.5),
  countdownLabel: text(12, 16),
  button: text(17, 22, 'semiBold', -0.2),
  artistName: text(17, 22, 'semiBold', -0.2),
  artistStage: text(13, 18, 'medium'),
  artistTime: text(15, 20, 'medium'),
  heroArtist: text(36, 42, 'bold', -0.8),
  heroStage: text(15, 20, 'semiBold'),
  scheduleTime: text(14, 18, 'semiBold'),
  scheduleArtist: text(14, 18, 'semiBold'),
  tabLabel: text(11, 14, 'medium'),
  liveBadge: text(12, 16, 'semiBold', 0.2),
  body: text(17, 24),
  caption: text(13, 18),
} as const;
