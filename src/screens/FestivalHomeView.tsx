import { HomeShortcuts } from '../components/HomeShortcuts';
import { FestivalMemories } from '../components/FestivalMemories';
import { useFestivalNews, type FestivalNews } from '../hooks/useFestivalNews';
import { RouteLink } from '../components/RouteLink.web';
import { formatFestivalDateRange } from '../utils/festivalContent';
import { HOME_GUIDE_LINKS } from '../constants/homeGuide';
import { VENUE } from '../../shared/public-facts';
import { HERO_POSTER_SOURCE } from '../utils/heroPosterSource.web';
import { trackWebEvent } from '../utils/webAnalytics';
import { useHeroVideo } from '../hooks/useHeroVideo.web';
import React, { useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import { CountdownTimer } from '../components/CountdownTimer';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { FestivalArtistTile } from '../components/FestivalArtistTile.web';
import { FestivalEventCard } from '../components/FestivalEventCard';
import { FestivalWeather } from '../components/FestivalWeather.web';
import { FestivalNotifications } from '../components/FestivalNotifications.web';
import { APP_STORES } from '../constants/appDownload';
import { getArtistGenres } from '../utils/musicGenres';
import { useFestivalHomeHero } from '../hooks/useFestivalHome';
import { encodeSeoRouteId } from '../seo/seoRouteUtils';
import type { FestivalNotification } from '../../shared/notification-feed';
import type { FestivalWeather as Weather } from '../../shared/festival-weather';
import type { FestivalHomeAction, FestivalHomeModel } from './festivalHomeModel';
import type { HomeEventActions } from './FestivalHomeProgram';

export type FestivalHomeViewProps = {
  model: FestivalHomeModel;
  focused: boolean;
  savedIds: string[];
  favoriteKeys?: string[];
  eventActions: HomeEventActions;
  chatUnread?: number;
  openNotifications?: boolean;
  onNotificationsClosed?: () => void;
  showDownloads: boolean;
  topInset?: number;
  localNotifications?: FestivalNotification[];
  onAction: (action: FestivalHomeAction) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onNavigatePath: (path: string) => Promise<void>;
  onExternalLink?: (url: string) => Promise<void>;
  loadWeather?: () => Promise<Weather>;
  loadNotifications?: () => Promise<FestivalNotification[]>;
};

function HomeHeroCopy({
  model,
  onAction,
  eventActions,
  favoriteKeys,
  news,
}: Pick<FestivalHomeViewProps, 'model' | 'onAction' | 'eventActions' | 'favoriteKeys'> & { news: FestivalNews }) {
  const { festival } = model;
  const { program, finished, eyebrow, intro, titleParts, countdown } = useFestivalHomeHero(model, favoriteKeys);
  const heading = (
    <>
      <div className="fest-eyebrow">{eyebrow}</div>
      <h1>
        {intro && <span>{intro}</span>}
        <span>{titleParts}</span>
      </h1>
    </>
  );
  if (finished) {
    return (
      <div className="fest-hero-copy">
        {heading}
        <FestivalMemories />
      </div>
    );
  }
  if (program)
    return (
      <div className="fest-hero-copy">
        {heading}
        {program.length ? (
          <nav className="fest-home-program" aria-label="Ближайшие события">
            {program.map(({ key, ...event }) => {
              const path = event.kind === 'performance' ? '/schedule/live/' : '/autographs/';
              return (
                <FestivalEventCard
                  key={key}
                  {...event}
                  home
                  href={path + encodeURIComponent(encodeSeoRouteId(event.id))}
                  onPress={() => eventActions.open(event)}
                  onToggleFavorite={() => eventActions.toggle(event)}
                />
              );
            })}
          </nav>
        ) : null}
        <div className="fest-hero-actions fest-home-links">
          <RouteLink
            href="/schedule"
            className="fest-button"
            data-primary="true"
            navigate={() => void onAction({ type: 'schedule', view: 'schedule' })}
          >
            Расписание
          </RouteLink>
          <RouteLink
            href="/schedule?view=plan"
            className="fest-button"
            navigate={() => void onAction({ type: 'schedule', view: 'plan' })}
          >
            Мой план
          </RouteLink>
        </div>
        <HomeShortcuts live news={news}/>
      </div>
    );
  return (
    <div className="fest-hero-copy">
      {heading}
      <div className="fest-hero-countdown">
        <CountdownTimer {...countdown} />
      </div>
      <div className="fest-hero-actions">
        <RouteLink
          href={'/headliners/' + festival.year}
          className="fest-button"
          data-primary="true"
          navigate={() => void onAction({ type: 'lineup', year: festival.year })}
        >
          Кто приедет?
        </RouteLink>
      </div>
      <HomeShortcuts live={false} news={news}/>
    </div>
  );
}

export function FestivalHomeView({
  model,
  focused,
  savedIds,
  favoriteKeys,
  eventActions,
  chatUnread = 0,
  openNotifications,
  onNotificationsClosed,
  showDownloads,
  topInset = 0,
  localNotifications,
  onAction,
  onToggleFavorite,
  onNavigatePath,
  onExternalLink,
  loadWeather,
  loadNotifications,
}: FestivalHomeViewProps) {
  const { festival, center, artists, lineupYear } = model;
  const news = useFestivalNews(focused, localNotifications, loadNotifications);
  const videoRef = useRef<HTMLVideoElement>(null);
  const video = useHeroVideo(focused, videoRef);
  const [heroFailed, setHeroFailed] = useState(false);
  const hero = heroFailed ? HERO_POSTER_SOURCE.uri : model.heroImageUrl || HERO_POSTER_SOURCE.uri;
  const place =
    festival.locationShort
      .split(',')
      .at(-1)
      ?.trim()
      .replace(/^(?:с|д|дер|пос)\.\s*/i, '') || 'Лагуново';
  return (
    <section className="fest-screen" aria-label="Главная">
      <div className="fest-home-layout">
        <div className="fest-hero">
          {video.enabled && !video.failed ? (
            <video
              ref={videoRef}
              className="fest-hero-media"
              src={Asset.fromModule(require('../../assets/videos/background.webm')).uri}
              poster={hero}
              preload="none"
              muted loop playsInline controls={false}
              disablePictureInPicture
              aria-hidden="true"
              onError={video.onError}
            />
          ) : (
            <img
              className="fest-hero-media"
              src={hero}
              alt="Рок-фестиваль Улетай: сцена и зрители"
              fetchPriority="high"
              onError={() => setHeroFailed(true)}
            />
          )}
          <div className="fest-hero-top" style={topInset ? { paddingTop: 16 + topInset } : undefined}>
            <FestivalWeather
              key={`${center?.latitude}:${center?.longitude}`}
              focused={focused}
              place={place}
              latitude={center?.latitude}
              longitude={center?.longitude}
              onExternalLink={onExternalLink}
              loadWeather={loadWeather}
            />
            <div className="fest-hero-tools">
              <RouteLink
                href="/chat"
                className="fest-icon fest-notifications-trigger"
                aria-label={chatUnread ? `Чат, непрочитанных сообщений ${chatUnread}` : 'Чат'}
                navigate={() => void onAction({ type: 'chat' })}
              >
                <FestivalIcon name="chat" />
                {chatUnread ? (
                  <span className="fest-notification-badge" aria-hidden="true">
                    {chatUnread > 9 ? '9+' : chatUnread}
                  </span>
                ) : null}
              </RouteLink>
              <FestivalNotifications
                focused={focused}
                openRequested={openNotifications}
                onRequestClosed={onNotificationsClosed}
                onNavigate={onNavigatePath}
                news={news}
              />
              <button
                type="button"
                className="fest-icon"
                aria-label="Поиск артистов"
                onClick={() => void onAction({ type: 'lineup', year: festival.year, search: true })}
              >
                <FestivalIcon name="search" />
              </button>
            </div>
          </div>
          <HomeHeroCopy
            news={news}
            model={model}
            onAction={onAction}
            eventActions={eventActions}
            favoriteKeys={favoriteKeys}
          />
        </div>
        <div className="fest-inner">
          {artists.length ? (
            <section aria-labelledby="home-headliners-title">
              <div className="fest-heading">
                <div>
                  <h2 id="home-headliners-title">Хедлайнеры</h2>
                </div>
                <RouteLink
                  href={'/headliners/' + lineupYear}
                  className="fest-pill"
                  navigate={() => void onAction({ type: 'lineup', year: lineupYear })}
                >
                  Все артисты
                </RouteLink>
              </div>
              <div className="fest-grid">
                {artists.map((artist) => (
                  <FestivalArtistTile
                    key={artist.id}
                    id={artist.id}
                    name={artist.name}
                    imageUrl={artist.imageUrl}
                    subtitle={getArtistGenres(artist, 1)[0]}
                    onOpen={() => void onAction({ type: 'artist', id: artist.id })}
                    saved={savedIds.includes(artist.id)}
                    onSave={() => void onToggleFavorite(artist.id)}
                  />
                ))}
              </div>
            </section>
          ) : null}
          <section className="fest-home-guide" aria-labelledby="festival-location">
            <div className="fest-home-place">
              <h2 id="festival-location">{formatFestivalDateRange(festival)}</h2>
              <p className="fest-muted">{VENUE}</p>
            </div>
            <nav aria-label="Гид по фестивалю">
              {HOME_GUIDE_LINKS.map(({ href, label }) => (
                <RouteLink
                  key={href}
                  href={href}
                  className="fest-pill"
                  navigate={() => void onNavigatePath(href)}
                >
                  {label}
                </RouteLink>
              ))}
            </nav>
            <a
              className="fest-organizer"
              href="https://uletayfest.ru/"
              rel="noopener noreferrer"
              target="_blank"
            >
              Сайт организатора <FestivalIcon name="external" size={16} />
            </a>
          </section>
          {showDownloads ? (
            <section className="fest-downloads" aria-labelledby="home-downloads-title">
              <h2 id="home-downloads-title">Скачать приложение</h2>
              <div className="fest-download-buttons">
                {APP_STORES.map((store) => {
                  const content = (
                    <>
                      <img
                        src={store.image}
                        alt=""
                        width={32}
                        height={32}
                        loading="lazy"
                        decoding="async"
                      />
                      <span>
                        <small>{store.name === 'RuStore' ? 'Скачайте из' : 'Доступно в'}</small>
                        <strong>{store.name}</strong>
                      </span>
                    </>
                  );
                  return (
                    <a
                      key={store.name}
                      className="fest-button fest-store-button"
                      data-store={store.name}
                      href={store.href}
                      onClick={() =>
                        trackWebEvent('app_store_click', { store: store.name, placement: 'home' })
                      }
                    >
                      {content}
                    </a>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
