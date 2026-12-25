import { useState } from 'react';
import { getDefaultFestivalDate } from '../utils/scheduleHelpers';

type Choice = { windowKey: string; date: string };

/** The default follows festival time until the visitor picks a day. */
export function useFestivalSelectedDate(
  startDate: string,
  endDate: string,
  now: Date,
  initialDate?: string,
  demo = false,
): [string, (date: string) => void] {
  const [choices, setChoices] = useState<{ real?: Choice; demo?: Choice }>({});
  const mode = demo ? 'demo' : 'real';
  const windowKey = `${startDate}:${endDate}:${initialDate ?? ''}`;
  const choice = choices[mode];
  // A demo can use the same calendar dates as the published schedule.
  if (!demo && choices.demo) setChoices({ real: choices.real });
  const requested = initialDate && initialDate >= startDate && initialDate <= endDate ? initialDate : null;
  const date = choice?.windowKey === windowKey
    ? choice.date
    : requested ?? getDefaultFestivalDate(startDate, endDate, now);
  return [date, next => setChoices(current => ({ ...current, [mode]: { windowKey, date: next } }))];
}
