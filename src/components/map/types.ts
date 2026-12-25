import type {
  FestivalMapConfig,
  LatLng,
  MapFilterId,
  MapPathsGeoJson,
  MapPoiProperties,
  MapPoisGeoJson,
  MapZoneProperties,
  MapZonesGeoJson,
  RouteSegment,
  UserMapMarker,
  UserLocationState,
} from '../../types/map';
import type { MapPlaceMarker } from '../../utils/map/placeMarkers';

export type FestivalMapViewProps = {
  config: FestivalMapConfig;
  active?: boolean;
  zones?: MapZonesGeoJson;
  pois?: MapPoisGeoJson;
  paths?: MapPathsGeoJson;
  userLocation?: UserLocationState | null;
  userMarkers?: UserMapMarker[];
  meetingPoint?: LatLng;
  pickedPoint?: LatLng;
  routeSegments?: RouteSegment[];
  selectedZoneId?: string | null;
  selectedPoiId?: string | null;
  filter: MapFilterId;
  followUser: boolean;
  viewMode?: '2d' | '3d';
  lockViewMode?: boolean;
  viewInsets?: { top: number; bottom: number; sidePanel?: boolean };
  liveStages?: Record<string, string>;
  pitchGroup?: string;
  onPitchGroupPress?: (key:string) => void;
  coordinatePicking?: boolean;
  onMapInteraction?: () => void;
  onZonePress: (zone: GeoJSON.Feature<GeoJSON.Polygon, MapZoneProperties>, point?: LatLng) => void;
  onPoiPress: (poi: GeoJSON.Feature<GeoJSON.Point, MapPoiProperties>) => void;
  onPlacesPress?: (places: MapPlaceMarker[]) => void;
  onMapPress?: () => void;
  onMapCoordinatePress?: (coordinate: { lat: number; lng: number }) => void;
  onZoneRoute?: () => void;
  routing?: boolean;
  onMapReady?: (api: FestivalMapApi) => void;
  onMapLoaded?: () => void;
  onMapLoadError?: () => void;
};

export type FestivalMapApi = {
  showFestival?: () => void;
  zoomBy?: (delta: number) => void;
  flyTo: (lat: number, lng: number, zoom?: number, sheetHeight?: number) => void;
  fitRoute: (coordinates: [number, number][], sheetHeight?: number) => void;
};

export type { FestivalMapViewProps as Props };
