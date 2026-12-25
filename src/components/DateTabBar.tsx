import React, { useMemo } from 'react';
import { FilterTabs } from './FilterTabs';
import { FESTIVAL_TIMEZONE, parseFestivalDateOnly } from '../utils/festivalTime';
import { formatDateTabParts } from '../utils/scheduleHelpers';

type Props = {
  dates: string[];
  selectedDate: string;
  onSelect: (date: string) => void;
  variant?: 'red' | 'yellow';
};

export function DateTabBar({ dates, selectedDate, onSelect }: Props) {
  const items = useMemo(() => {
    const shortDay = new Intl.DateTimeFormat('ru-RU', { timeZone: FESTIVAL_TIMEZONE, weekday: 'short' });
    return dates.map(date => {
      const { day, month, weekday } = formatDateTabParts(date);
      const dateLabel = `${day} ${month}`;
      return {
        id: date,
        label: day,
        caption: month,
        detail: shortDay.format(parseFestivalDateOnly(date)).toLocaleUpperCase('ru'),
        accessibilityLabel: `${dateLabel}, ${weekday.toLocaleLowerCase('ru')}`,
      };
    });
  }, [dates]);

  return <FilterTabs layout="dates" label="Дни фестиваля" value={selectedDate} onChange={onSelect} items={items} />;
}
