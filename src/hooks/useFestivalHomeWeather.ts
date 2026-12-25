import { useEffect, useState } from 'react';
import { isFestivalWeather, type FestivalWeather } from '../../shared/festival-weather';
import { apiFetch } from '../api/apiFetch';

const WEATHER_REFRESH_MS = 5 * 60_000;

/** Keep the last valid forecast when a refresh fails or the native tab loses focus. */
export function useFestivalHomeWeather(focused: boolean) {
  const [weather, setWeather] = useState<FestivalWeather | null>(null);
  const [weatherError, setWeatherError] = useState(false);

  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function refresh() {
      try {
        const response = await apiFetch('/weather', { signal });
        const value = await response.json();
        if (signal.aborted) return;
        if (isFestivalWeather(value)) {
          setWeather(value);
          setWeatherError(false);
        } else {
          setWeatherError(true);
        }
      } catch {
        if (!signal.aborted) setWeatherError(true);
      }
    }

    void refresh();
    const timer = setInterval(refresh, WEATHER_REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [focused]);

  return { weather, weatherError };
}
