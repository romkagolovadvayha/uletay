import React from 'react';
import Svg, { Path } from 'react-native-svg';
const paths: Record<string, string> = {
  ticket: 'M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Zm11 0v3m0 3v2m0 3v3',
  document: 'M6 3h9l4 4v14H6V3Zm9 0v5h4M9 12h7M9 16h5',
  wallet: 'M4 6h15v14H4V6Zm0 0 12-3v3m1 7h4v4h-4v-4',
  phone: 'M7 2h10v20H7V2Zm0 4h10M11 18h2',
  battery: 'M5 5h14v15H5V5Zm4-3h6m-3 6-3 5h5l-3 5',
  cable: 'M8 2v4m4-4v4M6 6h8v4a4 4 0 0 1-8 0V6Zm4 8v4a3 3 0 0 0 6 0v-3m-2 0h4v-4h-4v4',
  tent: 'M2 20 12 3l10 17H2Zm10-17v17m-5 0 5-8 5 8M9 2l3 1 3-1',
  sleeping: 'M7 3h10v18H7V3Zm0 4h10M7 17h10M15 7v10M10 4v2',
  mat: 'M6 4h12v14H6V4Zm0 14a3 3 0 0 0 0 6h12v-6M9 8h6m-6 4h6',
  lamp: 'M8 8h8l-2 8h-4L8 8Zm0-4h8v4H8V4Zm2 12v5h4v-5M3 5l2 1m14 0 2-1M12 1v1',
  chair: 'M6 3h12v10H6V3Zm-2 10h16v4H4v-4Zm2 4-2 5m14-5 2 5M9 6h6',
  rain: 'M4 10a8 8 0 0 1 16 0H4Zm8 0v9a2 2 0 0 0 4 0M4 15l-1 3m17-3 1 3',
  hoodie: 'M8 7a4 4 0 0 1 8 0l5 3-3 6-2-2v7H8v-7l-2 2-3-6 5-3Zm0 0 4 3 4-3m-6 9h4',
  shirt: 'm8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0',
  socks: 'M6 3h7v11l-4 7a3 3 0 0 1-5-3l3-5V3m-1 4h7m3-4h4v11l-4 7',
  shoe: 'M4 6h5l3 6 8 3 1 5H3V10l1-4Zm-1 11h17m-9-5 2-2m1 4 2-2',
  hat: 'M6 14V9a6 6 0 0 1 12 0v5M3 14h18v4H3v-4Zm3 0h12',
  bottle: 'M9 2h6v4l2 3v12H7V9l2-3V2Zm0 4h6M7 12h10m-7 4h4',
  snack: 'M7 3h10l-1 3 3 5-2 10H7L5 11l3-5-1-3Zm0 0 2 3h6l2-3M8 14h8',
  cup: 'M4 6h13v12H4V6Zm13 2h3v6h-3M2 21h17',
  brush: 'M8 3h8v6H8V3Zm4 6v12m-2-18v4m4-4v4',
  wipes: 'M4 10h16v11H4V10Zm4 0V5l5-3 3 8M8 15h8m-6 3h4',
  towel: 'M5 3h14v18H5V3Zm3 0v18M5 17h14m-7 4v2m4-2v2',
  glasses: 'M2 13a4 4 0 1 0 8 0 4 4 0 0 0-8 0Zm12 0a4 4 0 1 0 8 0 4 4 0 0 0-8 0Zm-4-1h4M2 12V6h3m17 6V6h-3',
  sun: 'M8 9h8v12H8V9Zm2-4h4v4h-4V5ZM12 1v1m-7 2 1 1m12-1-1 1M3 9h2m14 0h2M10 15h4m-2-2v4',
  spray: 'M8 8h9v13H8V8Zm2-4h5v4h-5V4Zm2-2h5m2 2h2m-2 3 2 1M10 13h5',
  ear: 'M7 10a5 5 0 1 1 9 3c-3 2-2 7-6 7a3 3 0 0 1-3-3m3-8a2 2 0 1 1 4 0c0 2-3 2-3 4',
  medical: 'M5 6h14v15H5V6Zm4 0V3h6v3m-3 5v6m-3-3h6',
  bag: 'M5 7h14l-1 14H6L5 7Zm4 0V4h6v3m-6 5v5m6-5v5',
};
export function PackingIcon({ name, size = 26, color = '#ffda00' }: { name: string; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={paths[name] || paths.bag} /></Svg>;
}
