import { useCallback, useMemo, useRef, useState } from 'react';
import type { AppData } from '../types';
import type { CombinedRoute, LatLng } from '../types/map';
import { buildCombinedRouteToTarget } from '../utils/map/combinedRoute';

export type RoutePoint = { point: LatLng; name: string };
type Destination = RoutePoint & { zoneId?: string };
type MapData = Pick<AppData, 'festivalMap' | 'mapPaths' | 'mapPois' | 'mapZones'>;

type RouteState =
  | { status: 'idle'; start?: RoutePoint }
  | { status: 'pending'; start?: RoutePoint }
  | { status: 'ready'; start?: RoutePoint; destination: Destination; route: CombinedRoute };

type Options = {
  data: MapData;
  location: LatLng | null;
  onReady: (zoneId?: string) => void;
  onRestoreZone: (zoneId: string) => void;
};

export function useMapRoute({ data, location, onReady, onRestoreZone }: Options) {
  const { festivalMap, mapPaths, mapZones, mapPois } = data;
  const requestId = useRef(0);
  const [state, setState] = useState<RouteState>({ status: 'idle' });
  const [routeError, setRouteError] = useState<string | null>(null);

  const clearRoute = useCallback(() => {
    requestId.current += 1;
    setState({ status: 'idle' });
    setRouteError(null);
  }, []);

  // No start means use GPS if available. An explicit null means start at the entrance.
  const runRoute = useCallback(async (destination: Destination, start?: RoutePoint | null) => {
    const request = ++requestId.current;
    const { point, name, zoneId } = destination;
    const landmark = start ?? undefined;
    setState({ status: 'pending', start: landmark });
    setRouteError(null);

    function fail(message: string) {
      if (request !== requestId.current) return;
      setState({ status: 'idle', start: landmark });
      setRouteError(message);
      if (zoneId) onRestoreZone(zoneId);
    }

    try {
      // Let the pending state paint before route computation on a mobile CPU.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      if (request !== requestId.current) return;
      const route = await buildCombinedRouteToTarget({
        userLocation: start === undefined ? location : null,
        landmark, target: point, targetName: name,
        mapConfig: festivalMap, mapPaths, mapPois, mapZones,
      });
      if (request !== requestId.current) return;
      if (!route) {
        fail('До точки нет непрерывного пути по дорожкам. Выберите другой ориентир или уточните путь у сотрудника.');
        return;
      }
      setState({ status: 'ready', route, destination, start: landmark });
      onReady(zoneId);
    } catch {
      fail('Не удалось построить маршрут. Попробуйте ещё раз.');
    }
  }, [location, festivalMap, mapPaths, mapPois, mapZones, onReady, onRestoreZone]);

  const activeRoute = state.status === 'ready' ? state.route : null;
  const displaySegments = useMemo(() => activeRoute?.segments.filter(segment => segment.kind !== 'external'), [activeRoute]);

  return {
    activeRoute,
    destination: state.status === 'ready' ? state.destination : null,
    routeStart: state.start,
    routing: state.status === 'pending',
    displaySegments,
    routeError, setRouteError, runRoute, clearRoute,
  };
}
