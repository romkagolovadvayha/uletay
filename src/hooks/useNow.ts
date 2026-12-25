import { useEffect, useState } from 'react';
import { useClock } from '../context/ClockContext';

const TICK_MS = 30_000;

export function useNow(tickMs = TICK_MS, enabled = true): Date {
  const getNow = useClock();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setTick((value) => value + 1), tickMs);
    return () => clearInterval(timer);
  }, [getNow, tickMs, enabled]);

  return getNow();
}
