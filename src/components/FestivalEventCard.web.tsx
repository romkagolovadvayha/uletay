import React from 'react';
import { ArtistImage } from './ArtistImage';
import { FavoriteBurst } from './FavoriteBurst';
import { RouteLink } from './RouteLink.web';
import { eventCopy, type FestivalEventProps } from './festivalEvent';

export function FestivalEventCard(event: FestivalEventProps) {
  const { artist, imageUrl, subtitle, home, status, saved, onToggleFavorite, href, onPress } = event;
  const { live, state, countdown, accessible } = eventCopy(event);
  const content = (
    <>
      <div className="fest-event-art">
        <ArtistImage artist={artist} imageUrl={imageUrl} alt="" style={{ width: '100%', height: '100%' }} />
      </div>
      <div className="fest-event-copy">
        <h3>{artist}</h3>
        <div className="fest-event-meta">
          <span className="fest-event-range">
            <time>{event.startTime}</time><span>–</span><time>{event.endTime}</time>
          </span>
          {subtitle && <span className="fest-event-place">{subtitle}</span>}
        </div>
        <div className="fest-event-state">
          <strong data-highlight={status === 'upcoming' && state !== 'Скоро'}>{state}</strong>
          {live && (
            <span
              className="fest-event-track"
              role="progressbar"
              aria-label={artist}
              aria-valuenow={Math.floor(event.progress * 100)}
              aria-valuetext={countdown}
            >
              <span style={{ width: `${event.progress * 100}%` }} />
            </span>
          )}
          {countdown && <span>{countdown}</span>}
        </div>
        {event.conflict && (
          <span style={{ gridColumn: '1 / -1', color: '#ffab88', fontSize: 12, fontWeight: 600, overflowWrap: 'anywhere' }}>
            {event.conflict}
          </span>
        )}
      </div>
    </>
  );

  return (
    <article className="fest-event" data-status={status} data-home={!!home}>
      {href ? (
        <RouteLink className="fest-event-open" href={href} navigate={onPress} aria-label={accessible}>
          {content}
        </RouteLink>
      ) : (
        <button type="button" className="fest-event-open" onClick={onPress} aria-label={accessible}>
          {content}
        </button>
      )}
      {onToggleFavorite && (
        <FavoriteBurst isFavorite={saved} label={artist} size={21} onToggleFavorite={onToggleFavorite} />
      )}
    </article>
  );
}
