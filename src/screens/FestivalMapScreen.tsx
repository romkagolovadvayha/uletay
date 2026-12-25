import { NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { trackWebEvent } from '../utils/webAnalytics';
import { ios } from '../theme/ios';
import { useFocusEffect, useIsFocused, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeButton } from '../components/festival-native/native-controls';
import { MapLoadBoundary, useMapLoading } from '../components/map/MapLoadBoundary';
import { MapStageProgram } from '../components/map/MapStageProgram';
import { FestivalMapView } from '../components/map/FestivalMapView';
import { FilterTabs } from '../components/FilterTabs';
import { ScreenHeader } from '../components/ScreenHeader';
import { useNow } from '../hooks/useNow';
import { DeferredIonicons } from '../components/DeferredIonicons';
import { MotionPressable } from '../components/MotionPressable';
import type { FestivalMapApi } from '../components/map/types';
import { MapFabGroup } from '../components/map/MapFabGroup';
import { MapDirectionsSheet } from '../components/map/MapDirectionsSheet';
import { MeetingPanel } from '../components/map/MeetingPanel';
import { MapFilterChips } from '../components/map/MapFilterChips';
import { MapSearchPanel } from '../components/map/map-search-panel';
import { MapLocationBanner } from '../components/map/MapLocationBanner';
import { MapMotionConfig } from '../components/map/MapMotionConfig';
import { MapPoiPopup } from '../components/map/MapPoiPopup';
import { MapPoiCard } from '../components/map/MapPoiCard';
import { MapRoutePanel } from '../components/map/MapRoutePanel';
import { MapSavedPlacesPanel } from '../components/map/MapSavedPlacesPanel';
import { MapZoneCard } from '../components/map/MapZoneCard';
import { resolveMapData } from '../components/map/map-data';
import { useAppData } from '../context/DataContext';
import { useUserLocation } from '../hooks/useUserLocation';
import { useUserMapMarkers } from '../hooks/useUserMapMarkers';
import { ROAD_ENTRANCE } from '../data/festivalMap';
import type { RootTabParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { appFont, typography } from '../theme/typography';
import type {
  LatLng,
  MapFilterId,
  MapViewMode,
  UserMapMarker,
  UserMapMarkerKind,
} from '../types/map';
import { AUTOCAMP_GROUPS, autocampCoordinates, autocampGroup, pitchGroupId, zoneTitle } from '../utils/map/autocamp';
import { useMapRoute, type RoutePoint } from '../hooks/useMapRoute';
import { formatDistance, formatDuration, isInsideTerritory } from '../utils/map/geo';
import { getMapFilters } from '../utils/map/layerStyles';
import { poiCoordinate } from '../utils/map/poiData';
import { extractFenceZones, routeCrossesFenceZones } from '../utils/map/fenceRouting';
import { zoneTargetPoint } from '../utils/map/zoneGeo';
import type { MapPlaceMarker } from '../utils/map/placeMarkers';
import { zoneImageLayout } from '../utils/map/zoneFillImage';
import { isMeetingPointAllowed, readMeeting, type MeetingPoint } from '../utils/map/meeting';
import { hasPreliminaryPlan, takeHelpStart } from '../utils/map/visit';
import { addDaysToDateString, formatFestivalClock, getFestivalDateString } from '../utils/festivalTime';
import { getFestivalDates, getLivePerformances } from '../utils/scheduleHelpers';

type Navigation = BottomTabNavigationProp<RootTabParamList, 'MapTab'>;
type MapPanel =
  | { kind: 'search' | 'directions' | 'saved' }
  | { kind: 'nearby'; places: MapPlaceMarker[] };

type Props = {
  navigation: Navigation;
  route: RouteProp<RootTabParamList, 'MapTab'>;
};

function savedRoutePoint(marker: UserMapMarker): RoutePoint {
  return { point: marker.coordinate, name: marker.kind === 'car' ? 'Моя машина' : 'Моя палатка' };
}

function subscribeToAppState(notify: () => void) {
  const subscription = AppState.addEventListener('change', notify);
  return () => subscription?.remove();
}
const isForeground = () => AppState.currentState == null || AppState.currentState === 'active';

export function FestivalMapScreen({ route, navigation }: Props) {
  const focused = useIsFocused();
  const foreground = useSyncExternalStore(subscribeToAppState, isForeground, () => true);
  const mapActive = focused && foreground;
  const { width, height: windowHeight } = useWindowDimensions();
  const short = windowHeight <= 490 && width >= 540;
  const { data: appData, dataSource, refreshData, isLoading: dataRefreshing } = useAppData();
  const data = useMemo(() => resolveMapData(appData, dataSource), [appData, dataSource]);
  const mapConfig = data.festivalMap;
  // The map is useful without precise location. Ask only after the user taps locate.
  const { location, status, requestPermission } = useUserLocation(false);
  const mapApi = useRef<FestivalMapApi | null>(null);
  const handledRequest = useRef<RootTabParamList['MapTab']>(undefined);
  const { markers, saveMarker, removeMarker } = useUserMapMarkers();

  const [filterChoice, setFilterChoice] = useState<MapFilterId>('all');
  const [autocampGroupKey, setAutocampGroupKey] = useState('all');
  const [followUser, setFollowUser] = useState(false);
  const [viewMode, setViewMode] = useState<MapViewMode>('3d');
  const [routeViewMode, setRouteViewMode] = useState<MapViewMode>('2d');
  const nativeInsets = useSafeAreaInsets();
  const [moreControls, setMoreControls] = useState(false);
  const [mapSearchOpen, setMapSearchOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const [controlsHeight, setControlsHeight] = useState(0);
  const [topInset, setTopInset] = useState(64);
  const [routeMinimized, setRouteMinimized] = useState(false);
  const [mapPopupHeight, setMapPopupHeight] = useState(0);
  const [pickedZoneId, setPickedZoneId] = useState<string | null>(null);
  const [pickedPoiId, setPickedPoiId] = useState<string | null>(null);
  const [highlightZoneId, setHighlightZoneId] = useState<string | null>(null);
  const mapLoad = useMapLoading(mapActive && !!mapConfig?.enabled);
  const mapLoaded = mapLoad.loaded;
  const [locationRequested, setLocationRequested] = useState(false);
  const [panel, setPanel] = useState<MapPanel | null>(null);
  const mapInfoVisible = panel?.kind === 'search';
  const directionsVisible = panel?.kind === 'directions';
  const [placingMarkerKind, setPlacingMarkerKind] = useState<UserMapMarkerKind | 'meeting' | 'origin' | null>(null);
  const [objectPoint, setObjectPoint] = useState<LatLng>();
  const [pickedPoint, setPickedPoint] = useState<LatLng>();
  const [meeting, setMeeting] = useState<MeetingPoint | null>(null);
  const meetingTime = useRef<Pick<MeetingPoint, 'date' | 'time'> | null>(null);
  const [editingMeeting, setEditingMeeting] = useState(false);
  const preliminary = hasPreliminaryPlan(data.festival.year, data.mapZones, data.mapPois);
  // A festival night may end after midnight on the next calendar day.
  const meetingDates = useMemo(() => getFestivalDates(data.festival.startDate, addDaysToDateString(data.festival.endDate, 1)),
    [data.festival.startDate, data.festival.endDate]);

  const now = useNow(15_000, mapActive && !!mapConfig?.enabled && data.schedule.length > 0);
  const live = useMemo(() => mapActive ? getLivePerformances(data.schedule, now) : [], [mapActive, data.schedule, now]);
  const liveStages = useMemo(() => Object.fromEntries(live.map(item => [item.stageId, item.artist])), [live]);
  const onRouteReady = useCallback((zoneId?: string) => {
    setFollowUser(false);
    setRouteViewMode('2d');
    setRouteMinimized(false);
    trackWebEvent('route_started', { destination_type: zoneId ? 'zone' : 'poi' });
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);
  const onRestoreZone = useCallback((zoneId: string) => {
    setPickedZoneId(zoneId);
    setHighlightZoneId(null);
  }, []);
  const {
    activeRoute, destination: routeTarget, routeStart, routing, displaySegments,
    routeError, setRouteError, runRoute, clearRoute,
  } = useMapRoute({ data, location, onReady: onRouteReady, onRestoreZone });
  const mapMode = activeRoute ? routeViewMode : viewMode;
  const setMapMode = activeRoute ? setRouteViewMode : setViewMode;

  const availableFilters = useMemo(
    () => getMapFilters(data.mapZones, data.mapPois),
    [data.mapZones, data.mapPois],
  );
  const activeCategory = filterChoice === 'all' ? undefined : availableFilters.find(item => item.id === filterChoice);
  const filter = activeCategory?.id ?? 'all';

  const selectedZone = useMemo(() => pickedZoneId
    ? data.mapZones?.features.find(zone => zone.properties.id === pickedZoneId) ?? null
    : null, [pickedZoneId, data.mapZones]);

  const selectedPoi = useMemo(() => pickedPoiId
    ? data.mapPois?.features.find(poi => poi.properties.id === pickedPoiId) ?? null
    : null, [pickedPoiId, data.mapPois]);

  const arrival = useMemo(() => {
    const preferred = data.mapPois?.features.find(
      (item) => item.properties.id === 'plan-2026-entry-1' && item.properties.status !== 'closed',
    ) ?? data.mapPois?.features.find(
      (item) => item.properties.category === 'entrance' && item.properties.status !== 'closed',
    );
    return preferred ? { point: poiCoordinate(preferred), name: preferred.properties.name } : { point: ROAD_ENTRANCE };
  }, [data.mapPois]);

  const mapSelectedZoneId =
    highlightZoneId ?? pickedZoneId ?? selectedPoi?.properties.sourceZoneId ?? null;

  const outsideTerritory = useMemo(() => {
    if (!location || !mapConfig) return false;
    return !isInsideTerritory(location, mapConfig);
  }, [location, mapConfig]);

  const dismissPopup = useCallback(() => {
    clearRoute();
    setRouteMinimized(false);
    setMapSearchOpen(false);
    setPanel(null);
    setMoreControls(false);
    setPickedZoneId(null);
    setPickedPoiId(null);
    setHighlightZoneId(null);
    setPlacingMarkerKind(null);
    setPickedPoint(undefined);
    setObjectPoint(undefined);
    setMeeting(null);
    setEditingMeeting(false);
  }, [clearRoute]);

  useFocusEffect(
    useCallback(() => () => {
      handledRequest.current = undefined;
      dismissPopup();
    }, [dismissPopup]),
  );

  const openDirections = useCallback(() => {
    dismissPopup();
    setPanel({ kind: 'directions' });
  }, [dismissPopup]);

  const handleMapReady = useCallback((api: FestivalMapApi) => {
    mapApi.current = api;
  }, []);

  const handleLocate = useCallback(async () => {
    setPickedPoint(undefined);
    setLocationRequested(true);
    setFollowUser(!outsideTerritory);
    if (outsideTerritory) return;
    if (location) {
      mapApi.current?.flyTo(location.lat, location.lng, 17);
      return;
    }
    await requestPermission();
  }, [location, outsideTerritory, requestPermission]);

  const handleFestivalCenter = useCallback(() => {
    setFollowUser(false);
    setLocationRequested(false);
    if (mapConfig) {
      if (mapApi.current?.showFestival) mapApi.current.showFestival();
      else mapApi.current?.flyTo(mapConfig.center.lat, mapConfig.center.lng, mapConfig.defaultZoom);
    }
  }, [mapConfig]);

  useEffect(() => {
    if (mapActive && selectedZone && mapLoaded && !activeRoute) {
      const layout = zoneImageLayout(selectedZone);
      const size = Math.max(layout.widthMeters, layout.heightMeters, 1);
      const scale = 78271.51696 * Math.cos(layout.center.lat * Math.PI / 180);
      const zoom = Math.max(13, Math.min(selectedZone.properties.parentZoneId ? 20 : 18, Math.log2(scale * 240 / size)));
      mapApi.current?.flyTo(layout.center.lat, layout.center.lng, zoom, mapPopupHeight);
    }
  }, [mapActive, selectedZone, mapPopupHeight, mapLoaded, activeRoute]);

  useEffect(() => {
    if (!mapActive || !mapLoaded) return;
    if (displaySegments) {
      mapApi.current?.fitRoute(displaySegments.flatMap(segment => segment.coordinates), routeMinimized ? 0 : mapPopupHeight);
      return;
    }
    const target = meeting?.coordinate ?? (selectedPoi ? poiCoordinate(selectedPoi) : undefined);
    if (!target) return;
    mapApi.current?.flyTo(target.lat, target.lng, 18, mapPopupHeight);
  }, [mapActive, mapLoaded, selectedPoi, displaySegments, meeting?.coordinate, mapPopupHeight, routeMinimized]);

  const reroute = (start: RoutePoint | null) => {
    if (!routeTarget) return;
    setPlacingMarkerKind(null);
    setRouteMinimized(false);
    void runRoute(routeTarget, start);
  };

  const handleZoneRoute = useCallback(async () => {
    if (!selectedZone || selectedZone.properties.accessRestricted) return;

    const zoneId = selectedZone.properties.id;
    setHighlightZoneId(zoneId);
    setPickedZoneId(null);
    await runRoute({ point: zoneTargetPoint(selectedZone, data.mapZones), name: selectedZone.properties.name, zoneId });
  }, [selectedZone, runRoute, data.mapZones]);

  const handlePoiRoute = useCallback(async () => {
    if (!selectedPoi || selectedPoi.properties.status === 'closed') return;
    const target = poiCoordinate(selectedPoi, data.mapZones);
    await runRoute({ point: target, name: selectedPoi.properties.name }, routeStart);
  }, [runRoute, selectedPoi, data.mapZones, routeStart]);

  useFocusEffect(useCallback(() => {
    const params = route.params;
    if (!params || handledRequest.current === params) return;
    if (params.directions === true) {
      handledRequest.current = params;
      openDirections();
      navigation.replaceParams({});
      return;
    }
    if (!mapConfig?.enabled || !(params.poiId || params.category || params.meet != null || params.at != null)) return;
    const poi = data.mapPois?.features.find(item => item.properties.id === params.poiId);
    if (params.poiId && !poi && dataRefreshing) return;
    handledRequest.current = params;
    dismissPopup();
    setFollowUser(false);
    setFilterChoice('all');
    if (params.meet != null || params.at != null) {
      const shared = readMeeting(params.meet, params.at, mapConfig, meetingDates);
      if (shared) setMeeting(shared);
      else setRouteError('Не удалось открыть встречу. Проверьте дату и точку на карте фестиваля.');
      return;
    }
    if (params.category && !params.poiId) {
      const choice = availableFilters.find(item => item.id === params.category);
      if (choice) setFilterChoice(choice.id);
      else setRouteError('Точки этой категории пока не отмечены на карте.');
      handleFestivalCenter();
      navigation.replaceParams({});
      return;
    }
    if (!poi) {
      setRouteError('Точка больше не отмечена на карте.');
      return;
    }
    setPickedPoiId(poi.properties.id);
    if (params.routeTo !== true || poi.properties.status === 'closed') return;
    navigation.replaceParams({});
    const landmark = data.mapPois?.features.find(item =>
      item.properties.id === params.originPoiId && item.properties.status !== 'closed');
    const device = params.originPoiId && !landmark ? takeHelpStart(params.originPoiId) : null;
    const start = landmark ? { point: poiCoordinate(landmark, data.mapZones), name: landmark.properties.name }
      : device ? { point: device, name: 'Моё местоположение' } : undefined;
    if (params.originPoiId && !start) {
      setRouteError('Начальная точка недоступна. Выберите ориентир заново.');
      return;
    }
    void runRoute({ point: poiCoordinate(poi, data.mapZones), name: poi.properties.name }, start);
  }, [route.params, data.mapPois, data.mapZones, mapConfig, dataRefreshing, runRoute, dismissPopup,
    meetingDates, availableFilters, openDirections, navigation, handleFestivalCenter, setRouteError]));

  const frameAutocamp = useCallback((key: string) => {
    const group = autocampGroup(key);
    if (!group) return;
    const points = autocampCoordinates(data.mapZones, group);
    if (points.length) mapApi.current?.fitRoute(points);
  }, [data.mapZones]);

  const focusAutocampGroup = useCallback((key: string) => {
    if (!autocampGroup(key)) return;
    dismissPopup();
    setAutocampGroupKey(key);
    setFollowUser(false);
    setViewMode('2d');
    if (key === autocampGroupKey && filter === 'autocamp') frameAutocamp(key);
  }, [frameAutocamp, autocampGroupKey, filter, dismissPopup]);

  // A card and a route each take over the camera. When closed, restore the
  // checked row instead of leaving a single enlarged pitch or the whole route.
  const showCampRows = filter === 'autocamp' && mapLoaded && !activeRoute && !routing &&
    !pickedZoneId && !pickedPoiId && !placingMarkerKind && !meeting && !followUser;
  useEffect(() => {
    if (!mapActive || !showCampRows) return;
    frameAutocamp(autocampGroupKey);
  }, [mapActive, showCampRows, autocampGroupKey, frameAutocamp]);

  const handleFilterChange = useCallback(
    (next: MapFilterId) => {
      setFilterChoice(next);
      if (next === 'autocamp') {
        focusAutocampGroup('all');
        return;
      }
      dismissPopup();
      setFollowUser(false);
      if (filter === 'autocamp') {
        // Leave the close-up of the numbered row before showing the grounds.
        setViewMode('3d');
        handleFestivalCenter();
      }
    },
    [dismissPopup, filter, focusAutocampGroup, handleFestivalCenter],
  );

  const saveAtCurrentLocation = useCallback(
    (kind: UserMapMarkerKind) => {
      if (!location) return;
      saveMarker(kind, location, location.accuracy);
    },
    [location, saveMarker],
  );

  const placeMarkerOnMap = useCallback((kind: UserMapMarkerKind) => {
    setPanel(null);
    setPlacingMarkerKind(kind);
    setPickedPoiId(null);
    setPickedZoneId(null);
  }, []);

  const placeMeeting = () => {
    meetingTime.current = meeting ? { date: meeting.date, time: meeting.time } : null;
    dismissPopup();
    setFollowUser(false);
    setFilterChoice('all');
    setPlacingMarkerKind('meeting');
  };

  const chooseMeeting = (coordinate: LatLng) => {
    if (!mapConfig || !isMeetingPointAllowed(coordinate, mapConfig)) {
      setRouteError('Выберите место в пределах площадки фестиваля.');
      return;
    }
    const soon = new Date(Date.now() + 15 * 60_000);
    const today = getFestivalDateString(soon);
    const current = meetingDates.includes(today);
    dismissPopup();
    setFollowUser(false);
    setEditingMeeting(true);
    const previous = placingMarkerKind === 'meeting' ? meetingTime.current : null;
    setMeeting({ coordinate, date: previous?.date ?? (current ? today : meetingDates[0]),
      time: previous?.time ?? (current ? formatFestivalClock(soon) : '18:00') });
  };

  // A free pin must be in bounds and outside every restricted zone. An
  // existing venue's official meeting point is validated separately.
  const fences = useMemo(() => extractFenceZones(data.mapZones), [data.mapZones]);
  const canDropPin = (point: LatLng) => mapConfig && isMeetingPointAllowed(point, mapConfig) &&
    !routeCrossesFenceZones([[point.lng, point.lat]], fences);

  const controlsInset = Platform.OS === 'web' ? undefined : { bottom: NATIVE_NAV_HEIGHT + nativeInsets.bottom };
  const destination = data.festival.locationShort || data.festival.location;
  const directions = (
    <MapDirectionsSheet
      center={arrival.point}
      location={mapConfig?.enabled && arrival.name ? `${destination} · ${arrival.name}` : destination}
      preliminary={preliminary}
      year={data.festival.year}
      rules={data.rules}
    />
  );

  const stageLink = selectedPoi?.properties.link ?? (selectedZone?.properties.zoneType === 'stage_area'
    ? data.mapPois?.features.find(poi => poi.properties.sourceZoneId === pickedZoneId)?.properties.link
    : undefined);
  const stageId = stageLink?.type === 'stage' ? stageLink.id : undefined;
  const stageProgram = stageId === 'ren-tv' || stageId === 'south' || stageId === 'west' ? (
    <MapStageProgram stageId={stageId} schedule={data.schedule} now={now}
      live={live.find(item => item.stageId === stageId)}
      onProgram={() => navigation.navigate('ScheduleTab', { screen: 'FullSchedule', params: { stageId } })}
      onOpen={performanceId => navigation.navigate('ScheduleTab', {
        state: { index: 0, routes: [{ name: 'LiveDetail', params: { performanceId } }] },
      })} />
  ) : null;

  if (!mapConfig?.enabled) {
    return (
      <SafeAreaView nativeID="festival-map-screen" style={styles.safe} edges={['top']}>
        <ScreenHeader title="Карта" overlay />
        <Text style={styles.empty}>Карта скоро появится</Text>
        <MapPoiPopup title="Как добраться" visible={directionsVisible} onClose={dismissPopup}>
          {directionsVisible ? directions : null}
        </MapPoiPopup>
      </SafeAreaView>
    );
  }

  const modeButton = (
    <MotionPressable accessibilityRole="button" style={styles.mode}
      accessibilityLabel={mapMode === '3d' ? 'Показать карту сверху' : 'Показать объёмную карту'}
      onPress={() => { setMapMode(mapMode === '3d' ? '2d' : '3d'); setPanel(null); setMapSearchOpen(false); }}>
      <Text style={styles.modeLabel}>{mapMode === '3d' ? '2D' : '3D'}</Text>
    </MotionPressable>
  );
  const selectedGroup = filter === 'autocamp' && autocampGroupKey !== 'all'
    ? autocampGroup(autocampGroupKey) : undefined;

  // Pair each title with its content so every state uses the same sheet,
  // including transitions from a place to routing and then to a route.
  let popup: { title: string; content: React.ReactNode } | null = null;
  if (panel?.kind === 'nearby') {
    const nearbyPlaces = panel.places;
    popup = {
      title: `Места рядом · ${nearbyPlaces.length}`,
      content: (
        <View>
          {nearbyPlaces.map(place => (
            <MotionPressable key={`${place.kind}:${place.id}`} accessibilityRole="button" accessibilityLabel={place.name}
              style={styles.nearbyPlace} onPress={() => {
                dismissPopup();
                if (place.kind === 'zone') setPickedZoneId(place.id);
                else setPickedPoiId(place.id);
              }}>
              <Text style={[styles.nearbyGlyph, { color: place.color }]}>{place.glyph}</Text>
              <Text style={styles.nearbyName}>{place.name}</Text>
            </MotionPressable>
          ))}
        </View>
      ),
    };
  } else if (mapInfoVisible) {
    popup = {
      title: 'Найти на карте',
      content: (
        <View style={styles.actionRow}>
          <MapSearchPanel zones={data.mapZones} pois={data.mapPois} open={mapSearchOpen}
            origin={outsideTerritory ? null : location}
            onOpen={() => setMapSearchOpen(true)}
            onClose={() => setMapSearchOpen(false)}
            onSelectZone={zone => {
              dismissPopup();
              setFollowUser(false);
              const group = pitchGroupId(zone.properties);
              setFilterChoice(group ? 'autocamp' : 'all');
              if (group) {
                setViewMode('2d');
                setAutocampGroupKey(group);
              }
              setPickedZoneId(zone.properties.id);
            }}
            onSelectPoi={poi => {
              dismissPopup();
              setFollowUser(false);
              setFilterChoice('all');
              setPickedPoiId(poi.properties.id);
            }}
          >
            <MapFilterChips items={availableFilters} value={filter}
              onChange={handleFilterChange} />
            {filter === 'autocamp' && (
              <FilterTabs role="radiogroup" items={AUTOCAMP_GROUPS} value={autocampGroupKey} label="Диапазоны номеров мест автокемпинга"
                onChange={focusAutocampGroup} />
            )}
            <View style={styles.actionRow}>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Машина и палатка" style={styles.menuItem}
                onPress={() => { dismissPopup(); setPanel({ kind: 'saved' }); }}>
                <DeferredIonicons name="bookmark-outline" size={18} color={colors.primary} />
                <Text style={styles.shortcutLabel} numberOfLines={1}>Мои места</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Общий вид" style={styles.mode}
                onPress={() => { dismissPopup(); setFilterChoice('all'); handleFestivalCenter(); }}>
                <DeferredIonicons name="scan-outline" size={20} color={colors.text} />
              </MotionPressable>
              {modeButton}
              <MotionPressable accessibilityRole="button" accessibilityLabel="Другие действия" style={styles.mode}
                accessibilityState={{ expanded: moreControls }} onPress={() => setMoreControls(value => !value)}>
                <DeferredIonicons name={moreControls ? 'chevron-up' : 'ellipsis-horizontal'} size={21} color={colors.text} />
              </MotionPressable>
            </View>
            {moreControls && (
                <View style={styles.actionRow}>
                  <MotionPressable accessibilityRole="button" accessibilityLabel="Отдалить карту" style={styles.mode}
                    onPress={() => { dismissPopup(); setFollowUser(false); mapApi.current?.zoomBy?.(-1); }}>
                    <DeferredIonicons name="remove" size={22} color={colors.text} />
                  </MotionPressable>
                  <MotionPressable accessibilityRole="button" accessibilityLabel="Приблизить карту" style={styles.mode}
                    onPress={() => { dismissPopup(); setFollowUser(false); mapApi.current?.zoomBy?.(1); }}>
                    <DeferredIonicons name="add" size={22} color={colors.text} />
                  </MotionPressable>
                  <MotionPressable accessibilityRole="button" accessibilityLabel="Обновить объекты карты" disabled={dataRefreshing}
                    style={styles.menuItem} onPress={() => { void refreshData(true); }}>
                    <DeferredIonicons name="refresh" size={18} color={colors.text} />
                    <Text style={styles.shortcutLabel}>{dataRefreshing ? 'Обновляем…' : 'Обновить'}</Text>
                  </MotionPressable>
                </View>
            )}
          </MapSearchPanel>
        </View>
      ),
    };
  } else if (directionsVisible) {
    popup = { title: 'Как добраться', content: directions };
  } else if (panel?.kind === 'saved') {
    popup = {
      title: 'Мои места',
      content: (
        <MapSavedPlacesPanel
          markers={markers}
          userLocation={outsideTerritory ? null : location}
          onShow={marker => {
            dismissPopup();
            setFollowUser(false);
            setFilterChoice('all');
            mapApi.current?.flyTo(marker.coordinate.lat, marker.coordinate.lng, 19);
          }}
          onSaveHere={saveAtCurrentLocation}
          onPlaceOnMap={placeMarkerOnMap}
          onRoute={(marker) => {
            setPanel(null);
            void runRoute(savedRoutePoint(marker));
          }}
          onRemove={removeMarker}
        />
      ),
    };
  } else if (activeRoute) {
    if (!routeMinimized) popup = {
      title: 'Маршрут',
      content: <MapRoutePanel route={activeRoute} userLocation={location}
        starts={[
          { label: 'Указать на карте', choose: () => {
            setRouteMinimized(true);
            setFollowUser(false);
            setPlacingMarkerKind('origin');
          } },
          { label: 'От входа', choose: () => reroute(null) },
          ...(location && !outsideTerritory ? [{
            label: 'Моё местоположение',
            choose: () => reroute({ point: location, name: 'Моё местоположение' }),
          }] : []),
          ...markers.filter(marker => isInsideTerritory(marker.coordinate, mapConfig)).map(marker => {
            const start = savedRoutePoint(marker);
            return { label: start.name, choose: () => reroute(start) };
          }),
        ]}
        onMinimize={() => setRouteMinimized(true)} onClear={dismissPopup} />,
    };
  } else if (routing) {
    popup = {
      title: 'Строим маршрут…',
      content: <ActivityIndicator accessibilityRole="progressbar" color={colors.primary} style={styles.routingPanel} />,
    };
  } else if (meeting) {
    popup = {
      title: editingMeeting ? 'Назначить встречу' : 'Место встречи',
      content: <MeetingPanel point={meeting} dates={meetingDates} editing={editingMeeting}
        onChange={setMeeting} onPickAgain={placeMeeting} error={routeError}
        hasLocation={Boolean(location && !outsideTerritory)}
        onLocate={!location && status !== 'loading' ? () => {
          setLocationRequested(true);
          void requestPermission();
        } : undefined}
        onRoute={() => void runRoute({ point: meeting.coordinate, name: 'Место встречи · ' + meeting.time },
          outsideTerritory ? null : undefined)} />,
    };
  } else if (selectedPoi) {
    popup = {
      title: selectedPoi.properties.name,
      content: (
        <>
        {stageProgram}
        <MapPoiCard
          poi={selectedPoi}
          routeStartName={routeStart?.name}
          userLocation={routeStart ? null : location}
          outsideTerritory={!routeStart && outsideTerritory}
          festivalCenter={arrival.point}
          onRoute={handlePoiRoute}
          routing={routing}
          routeError={routeError}
        />
        {selectedPoi.properties.status !== 'closed' && <NativeButton style={styles.meetHere} icon="people-outline"
          label="Встретиться здесь" onPress={() => chooseMeeting(poiCoordinate(selectedPoi, data.mapZones))} />}
        </>
      ),
    };
  } else if (selectedZone) {
    popup = {
      title: zoneTitle(selectedZone.properties),
      content: (
        <>
        {stageProgram}
        <MapZoneCard
          zone={selectedZone}
          userLocation={location}
          outsideTerritory={outsideTerritory}
          festivalCenter={arrival.point}
          onRoute={handleZoneRoute}
          routing={routing}
          routeError={routeError}
        />
        {!selectedZone.properties.accessRestricted && <NativeButton style={styles.meetHere} icon="people-outline"
          label="Встретиться здесь" onPress={() => chooseMeeting(objectPoint ?? zoneTargetPoint(selectedZone, data.mapZones))} />}
        </>
      ),
    };
  }
  const popupVisible = popup !== null;
  const showActions = !popupVisible && !placingMarkerKind && !mapLoad.failure;
  const navHeight = controlsHeight && height ? Math.max(0, height - controlsHeight) : NATIVE_NAV_HEIGHT + nativeInsets.bottom;
  const sidePanel = Platform.OS === 'web' && short && popupVisible && !mapInfoVisible;
  const viewInsets = {
    sidePanel,
    top: topInset,
    bottom: popupVisible && !mapInfoVisible && !sidePanel
      ? mapPopupHeight + (Platform.OS === 'web' ? navHeight : 0) + 8
      : navHeight + (activeRoute && routeMinimized ? 68 : 10),
  };
  const closeMapPanel = () => {
    if (activeRoute && !routeMinimized) setRouteMinimized(true);
    else dismissPopup();
  };
  const onMapBackground = () => {
    setLocationRequested(false);
    if (activeRoute && routeMinimized) return;
    if (mapSearchOpen) setMapSearchOpen(false);
    else closeMapPanel();
  };

  const handleCoordinatePress = (coordinate: LatLng) => {
    if (placingMarkerKind === 'origin') {
      if (!isInsideTerritory(coordinate, mapConfig)) {
        setRouteError('Укажите начальную точку в пределах фестиваля.');
        return;
      }
      reroute({ point: coordinate, name: 'Выбранная точка' });
      return;
    }
    if (placingMarkerKind === 'meeting') {
      chooseMeeting(coordinate);
      return;
    }
    if (placingMarkerKind) {
      setRouteError(null);
      saveMarker(placingMarkerKind, coordinate);
      setPlacingMarkerKind(null);
      setPanel({ kind: 'saved' });
      return;
    }
    if (!popupVisible && !activeRoute && filter === 'all' && canDropPin(coordinate)) {
      setLocationRequested(false);
      setFollowUser(false);
      setPickedPoint(coordinate);
      return;
    }
    onMapBackground();
  };

  return (
    <MapMotionConfig>
      <SafeAreaView nativeID="festival-map-screen" style={styles.safe} edges={['top']}>
        <View style={styles.mapWrap} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
          <MapLoadBoundary load={mapLoad}>
            <FestivalMapView
              config={mapConfig}
              active={mapActive}
              zones={data.mapZones}
              pois={data.mapPois}
              paths={data.mapPaths}
              userLocation={outsideTerritory ? null : location}
              userMarkers={markers}
              meetingPoint={meeting?.coordinate}
              pickedPoint={pickedPoint}
              routeSegments={displaySegments}
              selectedZoneId={mapSelectedZoneId}
              selectedPoiId={pickedPoiId}
              filter={filter}
              followUser={followUser && !outsideTerritory}
              viewMode={mapMode}
              viewInsets={viewInsets}
              liveStages={liveStages}
              pitchGroup={filter === 'autocamp' ? autocampGroupKey : undefined}
              onPitchGroupPress={focusAutocampGroup}
              coordinatePicking={Boolean(placingMarkerKind)}
              onMapInteraction={() => { setPickedPoint(undefined); setFollowUser(false); setLocationRequested(false); setMapSearchOpen(false); }}
              onZonePress={(zone, point) => {
                dismissPopup();
                if (point && ['parking', 'camping', 'autocamp', 'comfort', 'trade'].includes(zone.properties.zoneType) &&
                  canDropPin(point)) {
                  setObjectPoint(point);
                }
                setFollowUser(false);
                setPickedZoneId(zone.properties.id);
              }}
              onPoiPress={(poi) => {
                dismissPopup();
                setFollowUser(false);
                setPickedPoiId(poi.properties.id);
              }}
              onPlacesPress={(places) => { dismissPopup(); if (places.length) setPanel({ kind: 'nearby', places }); }}
              onZoneRoute={handleZoneRoute}
              routing={routing}
              onMapPress={onMapBackground}
              onMapCoordinatePress={handleCoordinatePress}
              onMapReady={handleMapReady}
              onMapLoaded={mapLoad.ready}
              onMapLoadError={mapLoad.fail}
            />
          </MapLoadBoundary>
          <View nativeID="festival-map-controls" style={[styles.mapOverlay, controlsInset]} pointerEvents="box-none"
            onLayout={event => setControlsHeight(event.nativeEvent.layout.height)}>
            <View style={styles.mapTop} pointerEvents="box-none"
              onLayout={event => { if (showActions || placingMarkerKind) setTopInset(event.nativeEvent.layout.height + 4); }}>
              <View style={styles.searchRow} pointerEvents="box-none">
                {placingMarkerKind ? (
                  <View style={styles.placingBanner}>
                    <Text style={styles.placingText}>
                      {placingMarkerKind === 'origin' ? 'Укажите начало маршрута'
                        : placingMarkerKind === 'meeting' ? 'Укажите место встречи'
                        : 'Укажите на карте ' + (placingMarkerKind === 'car' ? 'машину' : 'палатку')}
                    </Text>
                    <MotionPressable accessibilityRole="button" accessibilityLabel="Отменить выбор места"
                      hitSlop={10} onPress={() => {
                        if (placingMarkerKind !== 'origin') { dismissPopup(); return; }
                        setRouteError(null);
                        setPlacingMarkerKind(null);
                        setRouteMinimized(false);
                      }}>
                      <Text style={styles.placingCancel}>Отмена</Text>
                    </MotionPressable>
                  </View>
                ) : showActions && (activeRoute ? modeButton : (
                  <>
                    <MotionPressable accessibilityRole="button" accessibilityLabel="Найти на карте"
                      style={activeCategory ? styles.mode : styles.shortcut}
                      onPress={() => { dismissPopup(); setLocationRequested(false); setPanel({ kind: 'search' }); }}>
                      <DeferredIonicons name="search-outline" size={21} color={colors.text} />
                      {!activeCategory && <Text style={styles.shortcutLabel}>Найти</Text>}
                    </MotionPressable>
                    {activeCategory && (
                      <MotionPressable accessibilityRole="button" accessibilityLabel={selectedGroup ? 'Все места автокемпинга' : 'Сбросить фильтр'}
                        style={styles.shortcut} onPress={() => selectedGroup ? focusAutocampGroup('all') : handleFilterChange('all')}>
                        <Text style={[styles.shortcutLabel, styles.activeLabel]} numberOfLines={1}>{selectedGroup?.label ?? activeCategory.label}</Text>
                        <DeferredIonicons name="close" size={18} color={colors.primary} />
                      </MotionPressable>
                    )}
                  </>
                ))}
              </View>
              {locationRequested && !popupVisible && (
                <View style={styles.banner}>
                  <MapLocationBanner embedded status={status} outsideTerritory={outsideTerritory} onRequestPermission={requestPermission} />
                </View>
              )}
            </View>
            {routeError && !popupVisible && !routing ? (
              <View style={styles.routeFailure} accessibilityLiveRegion="polite">
                <Text style={styles.mapInfoLabel}>{routeError}</Text>
              </View>
            ) : null}
            {showActions && (
              <>
                {pickedPoint && !activeRoute ? (
                  <View pointerEvents="box-none" style={styles.pointAction}>
                    <NativeButton style={styles.meetHere} icon="people-outline" label="Встретиться здесь"
                      onPress={() => chooseMeeting(pickedPoint)} />
                  </View>
                ) : (
                  <MapFabGroup onLocate={handleLocate} followUser={followUser && !outsideTerritory} />
                )}
                {activeRoute && (
                  <View pointerEvents="box-none" style={styles.shortcuts}>
                    <View style={styles.actionRow} pointerEvents="box-none">
                      <MotionPressable accessibilityRole="button" accessibilityLabel="Открыть маршрут"
                        style={styles.shortcut} onPress={() => setRouteMinimized(false)}>
                        <DeferredIonicons name="navigate" size={17} color={colors.primary} />
                        <Text style={styles.shortcutLabel} numberOfLines={1}>
                          {formatDistance(activeRoute.totalDistanceMeters)} · {formatDuration(activeRoute.totalDurationSeconds)}
                        </Text>
                      </MotionPressable>
                      <MotionPressable accessibilityRole="button" accessibilityLabel="Завершить маршрут"
                        style={styles.mode} onPress={dismissPopup}>
                        <DeferredIonicons name="close" size={21} color={colors.text} />
                      </MotionPressable>
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        <MapPoiPopup
          title={popup?.title ?? ''}
          visible={popupVisible}
          onHeightChange={setMapPopupHeight}
          onClose={closeMapPanel}
        >
          {popup?.content}
        </MapPoiPopup>
      </SafeAreaView>
    </MapMotionConfig>
  );
}

const styles = StyleSheet.create({
  meetHere: { ...ios.glassControl, marginTop: spacing.sm, width: '100%', minHeight: Platform.OS === 'web' ? 46 : 54, alignSelf: 'stretch' },
  pointAction: { position: 'absolute', bottom: spacing.md, left: spacing.lg, right: spacing.lg },
  shortcuts: {
    position: 'absolute', bottom: spacing.md, left: spacing.md, right: 68,
    alignItems: 'flex-start', gap: spacing.sm,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: '100%' },
  shortcut: {
    ...ios.glass, backgroundColor: colors.surfaceGlass, borderWidth: 0,
    flexShrink: 1, flexDirection: 'row', alignItems: 'center', minHeight: 46,
    paddingHorizontal: 12, gap: 6, borderRadius: 23,
  },
  shortcutLabel: { ...typography.caption, ...appFont('semiBold'), color: colors.text, flexShrink: 1 },
  activeLabel: { color: colors.primary },
  menuItem: { ...ios.glassControl, flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  mode: {
    ...ios.glassControl, width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
  },
  modeLabel: { ...appFont('bold'), color: colors.text, fontSize: 15 },
  nearbyPlace: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  nearbyGlyph: { width: 36, textAlign: 'center', fontSize: 13, ...appFont('bold') },
  nearbyName: { ...typography.body, color: colors.text, flex: 1 },
  safe: {
    flex: 1,
    backgroundColor: colors.pageBackground,
    ...(Platform.OS === 'web' ? { backgroundColor: 'transparent' } : {}),
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  mapOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    elevation: 10,
  },
  mapTop: { gap: 2, zIndex: 100, paddingTop: spacing.md },
  searchRow: { paddingRight: 65, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: spacing.md, gap: spacing.sm, marginBottom: 2 },
  banner: { marginHorizontal: spacing.md },
  mapInfoLabel: { ...typography.caption, color:colors.text },
  routeFailure: { position:'absolute', bottom:150, left:spacing.screen, right:80, backgroundColor:colors.surface,
    borderRadius:16, padding:spacing.md },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xxxl,
  },
  routingPanel: {
    paddingVertical: spacing.sm,
  },
  placingBanner: {
    ...ios.glass, borderWidth: 0, flex: 1, minHeight: 46, paddingHorizontal: spacing.md, borderRadius: 23,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  placingText: {
    ...typography.caption,
    color: colors.text,
    flex: 1,
  },
  placingCancel: {
    ...typography.caption, ...appFont('semiBold'),
    color: colors.primary,
  },
});
