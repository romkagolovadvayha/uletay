import { Ionicons } from '@expo/vector-icons';
import { loadAsync, FontDisplay } from 'expo-font';
import { useEffect, useState } from 'react';

export function useAppFonts() {
  const [iconsReady, setIconsReady] = useState(false);
  useEffect(() => {
    let active = true;
    const font = Object.fromEntries(Object.keys(Ionicons.font).map(name =>
      [name, { uri: '/fonts/Ionicons-v1.woff2', display: FontDisplay.SWAP }]));
    void loadAsync(font)
      .catch(() => loadAsync(Ionicons.font))
      .finally(() => { if (active) setIconsReady(true); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  return { loaded: true, iconsReady, error: null };
}
