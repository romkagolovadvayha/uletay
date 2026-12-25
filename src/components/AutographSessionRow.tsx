import React from 'react';
import { encodeSeoRouteId } from '../seo/seoRouteUtils';
import type { AutographSession, Headliner } from '../types';
import { resolveLinkedArtist, resolveLinkedImageUrl } from '../utils/headlinersCore';
import { getEndDateTime, getEventTiming, parseDateTime } from '../utils/performanceTime';
import { formatDayMonthLabel } from '../utils/scheduleHelpers';
import { FestivalEventCard } from './FestivalEventCard';
import { autographLocation } from './programEvents';

type Props = {
  sessions: AutographSession[];
  headliners: Headliner[];
  now: Date;
  selectedDate?: string;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onPress: (id: string) => void;
};

export function AutographSessionRows({
  sessions,
  headliners,
  now,
  selectedDate,
  isFavorite,
  onToggleFavorite,
  onPress,
}: Props) {
  // The lists are sorted by start. Simultaneous sessions share the next label.
  const next = sessions.find((item) => parseDateTime(item.date, item.startTime) > now);
  return sessions.map((session) => {
    const { id, date, startTime, endTime } = session;
    const timing = getEventTiming(parseDateTime(date, startTime), getEndDateTime(date, startTime, endTime), now);
    const place = autographLocation(session.location);
    const subtitle = [date === selectedDate ? '' : formatDayMonthLabel(date), place].filter(Boolean).join(' · ');
    const isNext = date === next?.date && startTime === next.startTime;
    return (
      <FestivalEventCard
        key={id}
        artist={resolveLinkedArtist(session, headliners) || session.artist}
        imageUrl={resolveLinkedImageUrl(session, headliners)}
        startTime={startTime}
        endTime={endTime}
        subtitle={subtitle}
        {...timing}
        label={timing.status === 'upcoming' ? (isNext ? 'Далее' : 'Скоро') : undefined}
        saved={isFavorite(id)}
        href={'/autographs/' + encodeURIComponent(encodeSeoRouteId(id))}
        onToggleFavorite={() => onToggleFavorite(id)}
        onPress={() => onPress(id)}
      />
    );
  });
}
