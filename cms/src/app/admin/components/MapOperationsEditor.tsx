'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Route } from 'lucide-react';
import {
  buildGraph,
  findInternalPathAsync,
  visitorPathFeatures,
  zoneTargetPoint,
  formatDistance,
  formatDuration,
  type RouteSegment,
} from '../../../../../src/components/map/editor';
import { selectionFeature, type MapSelection } from '@/lib/admin-map-model';
import type { MapPathsGeoJson, MapPoisGeoJson, MapZonesGeoJson } from '@/types';

export function MapOperationsEditor({
  zones,
  paths,
  pois,
  selection,
  onSelect,
  onRoute,
}: {
  zones: MapZonesGeoJson;
  paths: MapPathsGeoJson;
  pois: MapPoisGeoJson;
  selection: MapSelection;
  onSelect: (kind: 'zone' | 'poi', id: string) => void;
  onRoute: (route: RouteSegment[] | undefined) => void;
}) {
  const entrances = pois.features.filter(
    (p) => p.properties.category === 'entrance' && p.properties.status !== 'closed',
  );
  const [entranceId, setEntranceId] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const validation = useMemo(() => {
    const visitor = { type: 'FeatureCollection' as const, features: visitorPathFeatures(paths, zones) };
    const { nodes, adjacency } = buildGraph(visitor, 3);
    const visited = new Set<string>();
    let components = 0;
    for (const node of nodes.keys()) {
      if (visited.has(node)) continue;
      components++;
      const queue = [node];
      visited.add(node);
      while (queue.length)
        for (const edge of adjacency.get(queue.pop()!) ?? [])
          if (!visited.has(edge.to)) {
            visited.add(edge.to);
            queue.push(edge.to);
          }
    }
    return { components, paths: visitor.features.length };
  }, [zones, paths]);
  const selected = selectionFeature(selection, zones, paths, pois);
  const destination =
    selection && selection.kind !== 'path' && selected ? selection.kind + ':' + selection.id : '';
  const restricted =
    selected &&
    (('accessRestricted' in selected.properties && selected.properties.accessRestricted) ||
      ('status' in selected.properties && selected.properties.status === 'closed'));

  useEffect(() => {
    // Invalidate the async route result when the user edits its graph or destination.
    generation.current++;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResult('');
    setBusy(false);
    onRoute(undefined);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- generation is an async request token, not a DOM ref
      generation.current++;
    };
  }, [zones, paths, pois, selection, entranceId, onRoute]);

  async function checkRoute() {
    if (!selected || selection?.kind === 'path') return;
    const entrance = entrances.find((p) => p.properties.id === entranceId) ?? entrances[0];
    if (!entrance) return;
    const run = ++generation.current;
    setBusy(true);
    setResult('');
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    try {
      const from = entrance.properties.accessPoint ?? {
        lng: entrance.geometry.coordinates[0],
        lat: entrance.geometry.coordinates[1],
      };
      const target =
        selected.geometry.type === 'Polygon'
          ? zoneTargetPoint(selected as MapZonesGeoJson['features'][number])
          : (('accessPoint' in selected.properties ? selected.properties.accessPoint : undefined) ?? {
              lng: (selected.geometry as GeoJSON.Point).coordinates[0],
              lat: (selected.geometry as GeoJSON.Point).coordinates[1],
            });
      const route = restricted ? null : await findInternalPathAsync(paths, from, target, zones);
      if (run !== generation.current) return;
      setResult(
        route
          ? `${formatDistance(route.distanceMeters)} · ${formatDuration(route.durationSeconds)} пешком. Маршрут показан на карте.`
          : 'Маршрут недоступен. Проверьте вход у дорожки, соединения дорог и закрытые зоны.',
      );
      onRoute(route ? [{ ...route, kind: 'internal' }] : undefined);
    } catch {
      if (run === generation.current)
        setResult('Не удалось проверить маршрут. Проверьте геометрию дорожек.');
    } finally {
      if (run === generation.current) setBusy(false);
    }
  }

  return (
    <section id="map-navigation" className="map-route-check">
      <h3>Проверка маршрута</h3>
      <div className="map-route-controls">
        <label>
          Откуда
          <select
            disabled={!entrances.length}
            value={
              entrances.some((p) => p.properties.id === entranceId)
                ? entranceId
                : entrances[0]?.properties.id || ''
            }
            onChange={(e) => setEntranceId(e.target.value)}
          >
            {!entrances.length && <option value="">Нет открытых входов</option>}
            {entrances.map((p) => (
              <option key={p.properties.id} value={p.properties.id}>
                {p.properties.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Куда
          <select
            value={destination}
            onChange={(e) => {
              const value = e.target.value;
              onSelect(value.startsWith('zone:') ? 'zone' : 'poi', value.slice(value.indexOf(':') + 1));
            }}
          >
            <option value="" disabled>
              Выберите объект
            </option>
            <optgroup label="Точки">
              {pois.features.map(({ properties: p }) => (
                <option key={p.id} value={'poi:' + p.id}>
                  {p.name || 'Точка'}
                </option>
              ))}
            </optgroup>
            <optgroup label="Зоны">
              {zones.features.map(({ properties: p }) => (
                <option key={p.id} value={'zone:' + p.id}>
                  {p.name || 'Зона'}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button
          type="button"
          className="btn-primary"
          disabled={
            busy || !entrances.length || !selected || selection?.kind === 'path' || Boolean(restricted)
          }
          onClick={() => void checkRoute()}
        >
          <Route size={16} aria-hidden /> {busy ? 'Проверяем…' : 'Проверить маршрут'}
        </button>
      </div>
      <p className="hint">
        {restricted
          ? 'Объект закрыт для посетителей.'
          : !entrances.length
            ? 'Добавьте открытую точку категории «Вход / КПП».'
            : 'Маршрут учитывает закрытые участки, ограждения и пересечения дорожек.'}
      </p>
      {result && (
        <p role="status" className="map-route-result">
          {result}
        </p>
      )}
      <div className="map-network">
        <span>
          Участки для гостей <b>{validation.paths}</b>
        </span>
        <span>
          Сети дорожек <b>{validation.components}</b>
        </span>
      </div>
      {validation.components > 1 && (
        <p className="hint">Часть дорожек не соединена. Проверьте путь до нужного объекта.</p>
      )}
    </section>
  );
}
