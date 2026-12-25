import React from 'react';
import { ArtistImage } from '../components/ArtistImage';
import { FavoriteBurst } from '../components/FavoriteBurst.web';
import { FestivalArtistTile } from '../components/FestivalArtistTile.web';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { ScreenHeader } from '../components/ScreenHeader';
import { RouteLink } from '../components/RouteLink.web';
import { encodeSeoRouteId } from '../seo/seoRouteUtils';
import { getHeadlinerDisplayAlternateNames } from '../utils/headlinerGroups';
import { getArtistGenres } from '../utils/musicGenres';
import { useFavoriteSections, type FavoritesScreenProps } from './MyScheduleSections';

// The href and the in-app journey must both lead to the saved item, including on Ctrl+click.
function SavedTile({
  id,
  name,
  imageUrl,
  subtitle,
  onOpen,
  onRemove,
}: {
  id: string;
  name: string;
  imageUrl?: string;
  subtitle: string;
  onOpen: () => void;
  onRemove: () => void;
}) {
  return (
    <article className="fest-artist">
      <RouteLink
        href={'/foodcourt/' + encodeURIComponent(encodeSeoRouteId(id))}
        className="fest-artist-open"
        style={{ textDecoration: 'none' }}
        navigate={onOpen}
      >
        <div className="fest-artist-image">
          <ArtistImage
            imageUrl={imageUrl}
            alt=""
            variant="card"
            style={{ width: '100%', height: '100%' }}
          />
        </div>
        <div className="fest-artist-copy">
          <h2>{name}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </RouteLink>
      <FavoriteBurst label={name} isFavorite onToggleFavorite={onRemove} />
    </article>
  );
}

export function MyScheduleScreen({ navigation }: FavoritesScreenProps) {
  const { favorites, plan, artists, food, tabs, current, select } =
    useFavoriteSections(navigation);
  return (
    <section className="fest-screen" aria-label="Моё избранное">
      <ScreenHeader title="Моё избранное" back>
        <button
          type="button"
          className="fest-icon"
          aria-label="Настроить напоминания"
          onClick={() => navigation.navigate('MoreTab', { screen: 'Settings' })}
        >
          <FestivalIcon name="bell" />
        </button>
      </ScreenHeader>
      <div className="fest-inner" style={{ paddingTop: 0 }}>
        {favorites.isReady && (
          <RouteLink
            href="/schedule?view=plan"
            navigate={plan.open}
            style={{
              display: 'flex', gap: 12, alignItems: 'center', padding: 14, marginBottom: 14,
              background: 'rgba(255,255,255,.06)', color: 'var(--fest-yellow)', borderRadius: 14,
              textDecoration: 'none',
            }}
          >
            <FestivalIcon name="calendar" />
            <span style={{ display: 'grid', flex: 1, gap: 4 }}>
              <strong style={{ color: 'var(--fest-text)' }}>{plan.title}</strong>
              <span className="fest-muted" style={{ fontSize: 13 }}>{plan.subtitle}</span>
            </span>
            <span aria-hidden="true" style={{ fontSize: 24 }}>›</span>
          </RouteLink>
        )}
        <div
          className="fest-scroll-pills fest-favorites-tabs"
          role="group"
          aria-label="Разделы избранного"
        >
          {tabs.map((tab) => (
            <button
              type="button"
              className="fest-section-tab"
              key={tab.id}
              aria-pressed={current.id === tab.id}
              onClick={() => select(tab.id)}
            >
              {tab.label} · {tab.count}
            </button>
          ))}
        </div>
        {!favorites.isReady ? (
          <p role="status">Загружаем избранное…</p>
        ) : !current.count ? (
          <div className="fest-empty">
            <FestivalIcon name="heart" size={42} />
            <h2>{current.empty}</h2>
            <p className="fest-muted">{current.hint}</p>
            <button type="button" className="fest-button" data-primary="true" onClick={current.open}>
              {current.action}
            </button>
          </div>
        ) : current.id === 'artists' ? (
          <div className="fest-grid">
            {artists.map((item) => (
              <FestivalArtistTile
                key={item.id}
                id={item.id}
                name={item.name}
                imageUrl={item.imageUrl}
                alternateName={getHeadlinerDisplayAlternateNames(item).join(' · ')}
                subtitle={getArtistGenres(item, 2).join(' · ')}
                saved
                onSave={() => favorites.toggleArtistFavorite(item.id)}
                onOpen={() =>
                  navigation.navigate('HeadlinersTab', {
                    screen: 'HeadlinerDetail',
                    params: { headlinerId: item.id },
                  })
                }
              />
            ))}
          </div>
        ) : (
          <div className="fest-grid">
            {food.map((item) => (
              <SavedTile
                key={item.id}
                id={item.id}
                name={item.name}
                imageUrl={item.imageUrl}
                subtitle={[item.location, item.hours].filter(Boolean).join(' · ') || item.description}
                onRemove={() => favorites.toggleFoodFavorite(item.id)}
                onOpen={() =>
                  navigation.navigate('MoreTab', {
                    screen: 'FoodCourtDetail',
                    params: { vendorId: item.id },
                  })
                }
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
