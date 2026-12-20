import { featureCenter, moveZone, selectionFeature, type Coordinate, type MapSelection } from './admin-map-model';
import { nudgeLatLng, translateCoords } from './map-geometry';
import type { MapLayersState } from './use-map-editor-history';

type Selection = NonNullable<MapSelection>;
type Zone = MapLayersState['zones']['features'][number];

export function updateZoneLayer(state: MapLayersState, id: string, update: (zone: Zone) => Zone): MapLayersState {
  const old = state.zones.features.find(f => f.properties.id === id);
  if (!old) return state;
  const next = update(old);
  const accessPoint = next.properties.accessPoint;
  return {
    ...state,
    zones: {
      ...state.zones,
      features: state.zones.features.map(f => f === old ? next : f),
    },
    pois: accessPoint === old.properties.accessPoint ? state.pois : {
      ...state.pois,
      features: state.pois.features.map(f => f.properties.sourceZoneId === id
        ? { ...f, properties: { ...f.properties, accessPoint } }
        : f),
    },
  };
}

export function setLayerAccessPoint(
  state: MapLayersState,
  [lng, lat]: Coordinate,
  zoneId?: string,
  poiId?: string,
): MapLayersState {
  const accessPoint = { lng, lat };
  return {
    ...state,
    zones: {
      ...state.zones,
      features: state.zones.features.map(f => f.properties.id === zoneId
        ? { ...f, properties: { ...f.properties, accessPoint, accessPointGenerated: false } } : f),
    },
    pois: {
      ...state.pois,
      features: state.pois.features.map(f => f.properties.id === poiId || (zoneId && f.properties.sourceZoneId === zoneId)
        ? { ...f, properties: { ...f.properties, accessPoint } } : f),
    },
  };
}

export function hasChildZones(selection: Selection, zones: MapLayersState['zones']) {
  return selection.kind === 'zone' && zones.features.some(f => f.properties.parentZoneId === selection.id);
}

export function removeMapSelection(state: MapLayersState, selection: Selection): MapLayersState {
  const { zones, paths, pois } = state;
  if (hasChildZones(selection, zones)) return state;
  const keep = (feature: { properties: { id: string } }) => feature.properties.id !== selection.id;
  if (selection.kind === 'zone') return {
    ...state,
    zones: { ...zones, features: zones.features.filter(keep) },
    pois: { ...pois, features: pois.features.filter(f => f.properties.sourceZoneId !== selection.id) },
  };
  if (selection.kind === 'path') return { ...state, paths: { ...paths, features: paths.features.filter(keep) } };
  return { ...state, pois: { ...pois, features: pois.features.filter(keep) } };
}

export function duplicateMapSelection(state: MapLayersState, selection: Selection, id: string): MapLayersState {
  const { zones, paths, pois } = state;
  const source = selectionFeature(selection, zones, paths, pois);
  if (!source || selectionFeature({ kind: selection.kind, id }, zones, paths, pois)) return state;
  const center = featureCenter(source);
  const shifted = nudgeLatLng(center[1], center[0], 0, 8);
  const delta: Coordinate = [shifted.lng - center[0], shifted.lat - center[1]];
  const selected = (feature: { properties: { id: string } }) => feature.properties.id === selection.id;
  if (selection.kind === 'zone') {
    const copy = moveZone(zones.features.find(selected)!, delta);
    return { ...state, zones: { ...zones, features: [...zones.features, {
      ...copy, properties: { ...copy.properties, id, name: copy.properties.name + ' — копия' },
    }] } };
  }
  if (selection.kind === 'path') {
    const original = paths.features.find(selected)!;
    const coordinates = translateCoords(original.geometry.coordinates as Coordinate[], ...delta);
    return { ...state, paths: { ...paths, features: [...paths.features, {
      ...original, properties: { ...original.properties, id }, geometry: { type: 'LineString', coordinates },
    }] } };
  }
  const original = pois.features.find(selected)!;
  return { ...state, pois: { ...pois, features: [...pois.features, {
    ...original,
    properties: { ...original.properties, id, name: original.properties.name + ' — копия', sourceZoneId: undefined, accessPoint: undefined },
    geometry: { type: 'Point', coordinates: [shifted.lng, shifted.lat] },
  }] } };
}
