import { Ionicons } from '@expo/vector-icons';
import { loadAsync } from 'expo-font';
import { useEffect, useState } from 'react';

const nativeFonts = {
  FestivalDisplay: require('../../assets/fonts/FestivalDisplay.ttf'),
  FestivalSans: require('../../assets/fonts/FestivalSans.ttf'),
  FestivalSansMedium: require('../../assets/fonts/FestivalSansMedium.ttf'),
  FestivalSansSemiBold: require('../../assets/fonts/FestivalSansSemiBold.ttf'),
  FestivalSansBold: require('../../assets/fonts/FestivalSansBold.ttf'),
  FestivalSansExtraBold: require('../../assets/fonts/FestivalSansExtraBold.ttf'),
  FestivalSansBlack: require('../../assets/fonts/FestivalSansBlack.ttf'),
};

export function useAppFonts() {
  const [state, setState] = useState({ loaded: false, iconsReady: false });
  useEffect(() => {
    let active = true;
    const entries = Object.entries({ ...nativeFonts, ...Ionicons.font });
    // Wait for every face, even if one asset fails. A single early rejection
    // must not cause the first screen to cache fallback fonts for other weights.
    void Promise.allSettled(entries.map(([alias, file]) => loadAsync(alias, file))).then(results => {
      if (!active) return;
      let iconsReady = true;
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') return;
        const [alias] = entries[index];
        if (alias in Ionicons.font) iconsReady = false;
        if (__DEV__) console.warn(`Unable to load font ${alias}`, result.reason);
      });
      setState({ loaded: true, iconsReady });
    });
    return () => { active = false; };
  }, []);
  return state;
}
