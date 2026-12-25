'use client';

import { LocateFixed, Map as MapIcon, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLatestRef } from '@/hooks/useLatestRef';
import type { MapSelection } from '@/lib/admin-map-model';
import type { FestivalMapConfig, MapPathsGeoJson, MapPoisGeoJson, MapZonesGeoJson } from '@/types';
import type { VenueObjects } from '../../../../../src/types/map';
import {
  type RouteSegment,
  sendSiteImages,
  loadVenueFrame,
  postToVenue,
  buildSiteData,
  siteLine,
  sitePoint,
  siteRoutes,
} from '../../../../../src/components/map/editor';

type Props = {
  config: FestivalMapConfig;
  zones: MapZonesGeoJson;
  paths: MapPathsGeoJson;
  pois: MapPoisGeoJson;
  objects: VenueObjects;
  selection: MapSelection;
  routes?: RouteSegment[];
  onSelect?: (kind: 'zone' | 'poi', id: string) => void;
};

/** Preview draft objects in the same sandboxed scene as the visitor app. */
export default function AdminVenuePreview({ config, zones, paths, pois, objects, selection, routes, onSelect }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState('');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const data = useMemo(() => buildSiteData({ zones, paths, pois, filter: 'all' }), [zones, paths, pois]);
  useEffect(()=>{
    if (ready) return sendSiteImages(config,zones,path=>path,message=>postToVenue(frame,message));
  },[ready,config,zones]);
  const lines = useMemo(() => siteRoutes(routes), [routes]);
  const select = useLatestRef(onSelect);
  const places = useLatestRef(data.places);
  useEffect(() => loadVenueFrame(frame, setHtml, (message) => {
    if (message.type === 'ready') setReady(true);
    if (message.type === 'error') setFailed(true);
    if (message.type === 'place') {
      const match = places.current.find((p) => p.kind === message.kind && p.id === message.id);
      if (match) select.current?.(match.kind, match.id);
    }
  }, () => setFailed(true)), [attempt, places, select]);

  useEffect(() => {
    if (ready) postToVenue(frame, { type: 'site', data });
  }, [ready, data]);

  useEffect(() => {
    if (ready) postToVenue(frame, { type: 'objects', data: objects });
  }, [ready, objects]);

  useEffect(() => {
    if (!ready) return;
    const poi = selection?.kind === 'poi' ? pois.features.find((p) => p.properties.id === selection.id) : undefined;
    const zone = selection?.kind === 'zone' ? selection.id : poi?.properties.sourceZoneId;
    postToVenue(frame, {
      type: 'state',
      data: {
        zone, poi: poi?.properties.id,
        mode: lines.length ? '2d' : '3d', routes: lines, top: 52, bottom: 32,
      },
    });
    if (lines.length) {
      postToVenue(frame, { type: 'fit', points: lines.flatMap((r) => r.points) });
    } else if (selection?.kind === 'path') {
      const path = paths.features.find((p) => p.properties.id === selection.id);
      if (path?.geometry.coordinates.length) postToVenue(frame, { type: 'fit', points: siteLine(path.geometry.coordinates) });
    } else if (selection) {
      const place = data.places.find((p) => p.kind === (zone ? 'zone' : 'poi') && p.id === (zone ?? selection.id));
      if (place) {
        postToVenue(frame, { type: 'focus', x: place.x, z: place.z, zoom: place.number ? 20 : place.area ? 16 : 18 });
      } else if (poi) {
        const [x, z] = sitePoint(poi.geometry.coordinates);
        postToVenue(frame, { type: 'focus', x, z, zoom: 18 });
      }
    }
  }, [ready, selection, data, paths, pois, lines]);

  return (
    <div className="admin-map-frame" data-map-engine="venue">
      {html && !failed && (
        <iframe
          ref={frame}
          title="Предпросмотр карты фестиваля"
          className="admin-map-surface"
          sandbox="allow-scripts"
          srcDoc={html}
        />
      )}
      {failed ? (
        <div className="admin-map-error" role="alert">
          Не удалось открыть модель. Изменения остались в редакторе.
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setHtml('');
              setFailed(false);
              setReady(false);
              setAttempt((n) => n + 1);
            }}
          >
            Попробовать снова
          </button>
        </div>
      ) : !ready ? (
        <div className="admin-map-loading" role="status">
          <MapIcon size={25} aria-hidden />
          Загружаем модель фестиваля…
        </div>
      ) : (
        <>
          <button className="admin-map-home btn-secondary" type="button" onClick={() => postToVenue(frame, { type: 'home' })}>
            <LocateFixed size={16} aria-hidden /> Весь фестиваль
          </button>
          <div className="venue-zoom">
            <button className="admin-map-home btn-secondary" type="button" aria-label="Приблизить"
              onClick={() => postToVenue(frame, { type: 'zoom', delta: 1 })}>
              <Plus size={16} aria-hidden />
            </button>
            <button className="admin-map-home btn-secondary" type="button" aria-label="Отдалить"
              onClick={() => postToVenue(frame, { type: 'zoom', delta: -1 })}>
              <Minus size={16} aria-hidden />
            </button>
          </div>
          <small className="venue-credit">
            Рельеф Mapzen · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
          </small>
        </>
      )}
    </div>
  );
}
