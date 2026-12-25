'use client';

import { matchesAdminSearch } from '@/lib/admin-navigation';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Box,
  Check,
  CircleCheck,
  CircleHelp,
  Copy,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  MapPin,
  MousePointer2,
  Pentagon,
  Pencil,
  Redo2,
  Route,
  Save,
  Search,
  Settings2,
  Square,
  Trash2,
  Undo2,
  Waypoints,
  X,
} from 'lucide-react';

import { ContentRevision } from './ContentRevision';
import { AdminMapCanvas, type MapHandle } from './AdminMapCanvas';
import { MapLeaveGuard } from './MapLeaveGuard';
import { MapOperationsEditor } from './MapOperationsEditor';
import { SubmitButton } from './EditorForm';
import {
  editZoneVertex,
  moveZone,
  transformZone,
  transformCoordinate,
  transformZoneGroup,
  featureCenter,
  selectionFeature,
  POI_CATEGORIES,
  type Coordinate,
  type MapSelection,
} from '@/lib/admin-map-model';
import {
  polygonLabelLayout,
  type RouteSegment,
  buildingHeight,
} from '../../../../../src/components/map/editor';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  defaultZoneProps,
  PATH_KIND_LABELS,
  type DrawTool,
  ZONE_TYPE_LABELS,
} from '@/lib/map-draw-styles';
import {
  closeRing,
  newMapId,
  nudgeLatLng,
  openRing,
  rectToPolygon,
  translateCoords,
  type RectLayout,
} from '@/lib/map-geometry';
import {
  duplicateMapSelection,
  hasChildZones,
  removeMapSelection,
  setLayerAccessPoint,
  updateZoneLayer,
} from '@/lib/map-editing';
import { useMapEditorHistory } from '@/lib/use-map-editor-history';
import { useLatestRef } from '@/hooks/useLatestRef';
import type { VenueObjects } from '../../../../../src/types/map';
import type {
  FestivalMapConfig,
  MapAdminOverlay,
  MapPathProperties,
  MapPathsGeoJson,
  MapZoneProperties,
  MapPoisGeoJson,
  MapZoneType,
  MapZonesGeoJson,
} from '@/types';

const AdminVenuePreview = dynamic(() => import('./AdminVenuePreview'), { ssr: false });
const VenueObjectEditor = dynamic(() => import('./VenueObjectEditor'), {
  ssr: false,
  loading: () => (
    <div className="admin-map-frame" role="status">
      <div className="admin-map-loading">Загружаем 3D-редактор…</div>
    </div>
  ),
});

type Props = {
  config: FestivalMapConfig;
  zones: MapZonesGeoJson;
  paths: MapPathsGeoJson;
  pois: MapPoisGeoJson;
  overlay?: MapAdminOverlay;
  saveAction: (formData: FormData) => void | Promise<void>;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

const tools = [
  ['select', 'Выбор', MousePointer2],
  ['rect', 'Прямоугольник', Square],
  ['line', 'Линия', Waypoints],
  ['polygon', 'Полигон', Pentagon],
  ['poi', 'Точка', MapPin],
] as const;

const layerIcons = { zone: Pentagon, path: Waypoints, poi: MapPin };
const layerFilters = [
  ['all', 'Все'],
  ['zone', 'Зоны'],
  ['path', 'Линии'],
  ['poi', 'Точки'],
] as const;

function openSection(id: string) {
  const panel = document.getElementById(id);
  if (panel instanceof HTMLDetailsElement) {
    panel.open = true;
    panel.querySelector('summary')?.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  }
}

export function MapDrawEditor({
  config,
  zones: initialZones,
  paths: initialPaths,
  pois: initialPois,
  overlay,
  saveAction,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [routes, setRoutes] = useState<RouteSegment[]>();
  const [view, setView] = useState<'model' | 'edit' | 'plan' | 'visitor'>('model');
  const preview = view !== 'edit';
  const [helpers, setHelpers] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const [focus, setFocus] = useState<{
    coordinates: Coordinate;
    token: number;
    bounds?: [Coordinate, Coordinate];
  }>();
  const [pickingAccess, setPickingAccess] = useState(false);
  const [notice, setNotice] = useState('');
  const [tool, setTool] = useState<DrawTool>('select');
  const [newZoneType, setNewZoneType] = useState<MapZoneType>('building');
  const [newPathKind, setNewPathKind] = useState<MapPathProperties['pathKind']>('road');
  const [selection, setSelection] = useState<MapSelection>(null);
  const [checkingRoute, setCheckingRoute] = useState(false);
  const [help, setHelp] = useState(false);
  const [draftCoords, setDraftCoords] = useState<[number, number][]>([]);
  const { zones, paths, pois, objects, setZones, setPaths, setPois, setLayers, undo, redo, canUndo, canRedo } =
    useMapEditorHistory({
      zones: initialZones,
      paths: initialPaths,
      pois: initialPois,
      objects: config.venueObjects ?? {},
    });
  const [submitted, setSubmitted] = useState(false);
  const zonesJson = useMemo(() => JSON.stringify(zones), [zones]);
  const pathsJson = useMemo(() => JSON.stringify(paths), [paths]);
  const poisJson = useMemo(() => JSON.stringify(pois), [pois]);
  const objectsJson = useMemo(() => JSON.stringify(objects), [objects]);
  const initialJson = useMemo(
    () => ({
      zones: JSON.stringify(initialZones),
      paths: JSON.stringify(initialPaths),
      pois: JSON.stringify(initialPois),
      objects: JSON.stringify(config.venueObjects ?? {}),
    }),
    [initialZones, initialPaths, initialPois, config.venueObjects],
  );
  const dirty =
    zonesJson !== initialJson.zones ||
    pathsJson !== initialJson.paths ||
    poisJson !== initialJson.pois ||
    objectsJson !== initialJson.objects;
  const [zoneImageUploading, setZoneImageUploading] = useState(false);

  const markDirty = useCallback(() => setSubmitted(false), []);
  const changeObjects = useCallback(
    (next: VenueObjects) => {
      setLayers((prev) => (prev.objects === next ? prev : { ...prev, objects: next }));
      markDirty();
    },
    [markDirty, setLayers],
  );

  const chooseTool = useCallback((next: DrawTool) => {
    setTool(next);
    setPickingAccess(false);
    setDraftCoords([]);
    setNotice('');
    if (next !== 'select') {
      setSelection(null);
      setCheckingRoute(false);
      setRoutes(undefined);
    }
  }, []);

  const selectObject = useCallback(
    (kind: NonNullable<MapSelection>['kind'], id: string) => {
      setSelection({ kind, id });
      chooseTool('select');
      const feature = selectionFeature({ kind, id }, zones, paths, pois);
      if (feature) {
        const points =
          feature.geometry.type === 'Polygon'
            ? feature.geometry.coordinates.flat()
            : feature.geometry.type === 'LineString'
              ? feature.geometry.coordinates
              : [];
        setFocus({
          coordinates: featureCenter(feature),
          token: Date.now(),
          bounds: points.length
            ? [
                [Math.min(...points.map((c) => c[0])), Math.min(...points.map((c) => c[1]))],
                [Math.max(...points.map((c) => c[0])), Math.max(...points.map((c) => c[1]))],
              ]
            : undefined,
        });
      }
    },
    [zones, paths, pois, chooseTool],
  );

  const activeSelection = selection;

  const selectedZone = useMemo(
    () =>
      activeSelection?.kind === 'zone'
        ? zones.features.find((f) => f.properties.id === activeSelection.id)
        : undefined,
    [activeSelection, zones],
  );
  const selectedPath = useMemo(
    () =>
      activeSelection?.kind === 'path'
        ? paths.features.find((f) => f.properties.id === activeSelection.id)
        : undefined,
    [activeSelection, paths],
  );

  const selectedPoi =
    selection?.kind === 'poi' ? pois.features.find((f) => f.properties.id === selection.id) : undefined;
  const updateZone = useCallback(
    (
      id: string,
      updater: (
        z: GeoJSON.Feature<GeoJSON.Polygon, MapZoneProperties>,
      ) => GeoJSON.Feature<GeoJSON.Polygon, MapZoneProperties>,
    ) => {
      setLayers((prev) => updateZoneLayer(prev, id, updater));
      markDirty();
    },
    [markDirty, setLayers],
  );

  const updatePath = useCallback(
    (
      id: string,
      updater: (
        p: GeoJSON.Feature<GeoJSON.LineString, MapPathProperties>,
      ) => GeoJSON.Feature<GeoJSON.LineString, MapPathProperties>,
    ) => {
      setPaths((prev) => ({
        ...prev,
        features: prev.features.map((f) => (f.properties.id === id ? updater(f) : f)),
      }));
      markDirty();
    },
    [markDirty, setPaths],
  );

  const moveZoneGroup = useCallback(
    (id: string, delta: Coordinate) => {
      setLayers((prev) => ({
        ...prev,
        ...transformZoneGroup(
          prev.zones,
          prev.pois!,
          id,
          (f) => moveZone(f, delta),
          (c) => [c[0] + delta[0], c[1] + delta[1]],
        ),
      }));
      markDirty();
    },
    [setLayers, markDirty],
  );
  const rotateZoneGroup = (zone: MapZonesGeoJson['features'][number], angle: number, scale = 1) => {
    const center = featureCenter(zone);
    setLayers((prev) => ({
      ...prev,
      ...transformZoneGroup(
        prev.zones,
        prev.pois!,
        zone.properties.id,
        (f) => transformZone(f, angle, scale, center),
        (c) => transformCoordinate(c, center, angle, scale),
      ),
    }));
    markDirty();
  };

  const uploadZoneFillImage = useCallback(
    async (zoneId: string, file: File) => {
      setZoneImageUploading(true);
      try {
        const form = new FormData();
        form.append('file', file);
        form.append('kind', 'map');
        const res = await fetch('/api/upload', { method: 'POST', body: form, credentials: 'include' });
        const payload = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !payload.url) {
          throw new Error(payload.error ?? 'Не удалось загрузить изображение');
        }
        updateZone(zoneId, (f) => ({
          ...f,
          properties: { ...f.properties, fillImageUrl: payload.url },
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Ошибка загрузки';
        setNotice(message);
      } finally {
        setZoneImageUploading(false);
      }
    },
    [updateZone],
  );

  const deleteSelection = useCallback(() => {
    if (!activeSelection) return;
    if (hasChildZones(activeSelection, zones)) {
      setNotice('Внутри зоны есть отдельные места. Сначала перенесите или удалите их.');
      return;
    }
    setLayers((prev) => removeMapSelection(prev, activeSelection));
    setSelection(null);
    setPickingAccess(false);
    setNotice('');
    markDirty();
  }, [activeSelection, zones, markDirty, setLayers]);

  const duplicateSelection = useCallback(() => {
    if (!selection || !selectionFeature(selection, zones, paths, pois)) return;
    const id = newMapId(selection.kind);
    setLayers((prev) => duplicateMapSelection(prev, selection, id));
    setSelection({ kind: selection.kind, id });
    setPickingAccess(false);
    setNotice('');
    markDirty();
  }, [selection, zones, paths, pois, setLayers, markDirty]);

  const finishDraft = useCallback(() => {
    if (draftCoords.length < (tool === 'polygon' ? 3 : 2)) return;
    if (tool === 'line') {
      const id = newMapId('path');
      setPaths((prev) => ({
        ...prev,
        features: [
          ...prev.features,
          {
            type: 'Feature',
            properties: {
              id,
              name: PATH_KIND_LABELS[newPathKind ?? 'road'],
              pathKind: newPathKind ?? 'road',
            },
            geometry: { type: 'LineString', coordinates: [...draftCoords] },
          },
        ],
      }));
      setSelection({ kind: 'path', id });
    } else if (tool === 'polygon' && draftCoords.length >= 3) {
      const id = newMapId('zone');
      const props = defaultZoneProps(newZoneType, ZONE_TYPE_LABELS[newZoneType], id);
      setZones((prev) => ({
        ...prev,
        features: [
          ...prev.features,
          {
            type: 'Feature',
            properties: props,
            geometry: { type: 'Polygon', coordinates: [closeRing(draftCoords)] },
          },
        ],
      }));
      setSelection({ kind: 'zone', id });
    }
    setDraftCoords([]);
    setTool('select');
    markDirty();
  }, [draftCoords, tool, newPathKind, newZoneType, markDirty, setPaths, setZones]);

  const handleMapClick = useCallback(
    (coordinates: Coordinate) => {
      const [lng, lat] = coordinates;
      if (tool === 'poi') {
        const id = newMapId('poi');
        setPois((prev) => ({
          ...prev,
          features: [
            ...prev.features,
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates },
              properties: {
                id,
                name: 'Новая точка',
                category: 'info',
                status: 'open',
                link: { type: 'none' },
              },
            },
          ],
        }));
        setSelection({ kind: 'poi', id });
        setTool('select');
        markDirty();
        return;
      }
      if (tool === 'line' || tool === 'polygon') {
        setDraftCoords((prev) => [...prev, [lng, lat]]);
        return;
      }
      if (tool === 'rect') {
        const id = newMapId('zone');
        const layout: RectLayout = {
          center: { lat, lng },
          widthMeters: 24,
          heightMeters: 16,
          rotation: 0,
        };
        const props = {
          ...defaultZoneProps(newZoneType, ZONE_TYPE_LABELS[newZoneType], id),
          layout,
        };
        setZones((prev) => ({
          ...prev,
          features: [
            ...prev.features,
            { type: 'Feature', properties: props, geometry: rectToPolygon(layout) },
          ],
        }));
        setSelection({ kind: 'zone', id });
        setTool('select');
        markDirty();
        return;
      }
    },
    [tool, newZoneType, markDirty, setZones, setPois],
  );

  const toolRef = useLatestRef(tool);
  const finishDraftRef = useLatestRef(finishDraft);
  const deleteSelectionRef = useLatestRef(deleteSelection);
  const undoRef = useLatestRef(undo);
  const redoRef = useLatestRef(redo);

  useEffect(() => {
    if (preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (
        !editorRef.current?.contains(e.target as Node) ||
        (e.target as HTMLElement)?.isContentEditable
      )
        return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (draftCoords.length) {
          setDraftCoords((prev) => prev.slice(0, -1));
          return;
        }
        undoRef.current();
        markDirty();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        if (draftCoords.length) return;
        redoRef.current();
        markDirty();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (!checkingRoute) deleteSelectionRef.current();
        return;
      }
      if (e.key === 'Escape') {
        if (toolRef.current === 'select' && !pickingAccess) setSelection(null);
        chooseTool('select');
        return;
      }
      if (
        e.key === 'Enter' &&
        tag !== 'BUTTON' &&
        (toolRef.current === 'line' || toolRef.current === 'polygon')
      ) {
        e.preventDefault();
        finishDraftRef.current();
        return;
      }
      if (!draftCoords.length && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-5]$/.test(e.key))
        chooseTool(tools[Number(e.key) - 1][0]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    preview,
    draftCoords.length,
    markDirty,
    deleteSelectionRef,
    finishDraftRef,
    redoRef,
    toolRef,
    undoRef,
    chooseTool,
    pickingAccess,
    checkingRoute,
  ]);

  const setAccessPoint = useCallback(
    (coordinate: Coordinate) => {
      const zoneId = selectedZone?.properties.id ?? selectedPoi?.properties.sourceZoneId;
      setLayers((prev) => setLayerAccessPoint(prev, coordinate, zoneId, selectedPoi?.properties.id));
      setPickingAccess(false);
      markDirty();
    },
    [selectedZone, selectedPoi, setLayers, markDirty],
  );

  const layout = selectedZone?.properties.layout;
  const handles = useMemo<MapHandle[]>(() => {
    if (tool !== 'select' || pickingAccess) return [];
    const result: MapHandle[] = [];
    const selected = selectedZone ?? selectedPath ?? selectedPoi;
    if (!selected) return result;
    const origin = featureCenter(selected);
    result.push({
      id: 'move',
      coordinate: origin,
      title: 'Перетащить объект',
      onCommit: (coordinate) => {
        const delta: Coordinate = [coordinate[0] - origin[0], coordinate[1] - origin[1]];
        if (selectedZone) moveZoneGroup(selectedZone.properties.id, delta);
        else if (selectedPath)
          updatePath(selectedPath.properties.id, (f) => ({
            ...f,
            geometry: {
              type: 'LineString',
              coordinates: translateCoords(f.geometry.coordinates as Coordinate[], ...delta),
            },
          }));
        else if (selectedPoi) {
          setPois((prev) => ({
            ...prev,
            features: prev.features.map((f) =>
              f.properties.id === selectedPoi.properties.id
                ? { ...f, geometry: { type: 'Point', coordinates: coordinate } }
                : f,
            ),
          }));
          markDirty();
        }
      },
    });
    if (selectedZone && !selectedZone.properties.layout)
      openRing(selectedZone.geometry.coordinates[0] as Coordinate[]).forEach((coordinate, index) => {
        result.push({
          id: `vertex-${index}`,
          coordinate,
          title: `Вершина ${index + 1}`,
          kind: 'vertex',
          onCommit: (c) => updateZone(selectedZone.properties.id, (f) => editZoneVertex(f, index, c)),
        });
      });
    if (selectedPath)
      selectedPath.geometry.coordinates.forEach((coordinate, index) => {
        result.push({
          id: `vertex-${index}`,
          coordinate: coordinate as Coordinate,
          title: `Вершина ${index + 1}`,
          kind: 'vertex',
          onCommit: (c) =>
            updatePath(selectedPath.properties.id, (f) => ({
              ...f,
              geometry: {
                type: 'LineString',
                coordinates: f.geometry.coordinates.map((point, i) => (i === index ? c : point)),
              },
            })),
        });
      });
    const access = (selectedZone ?? selectedPoi)?.properties.accessPoint;
    if (access)
      result.push({
        id: 'access',
        coordinate: [access.lng, access.lat],
        title: 'Вход для маршрута',
        kind: 'access',
        onCommit: setAccessPoint,
      });
    return result;
  }, [
    selectedZone,
    selectedPath,
    selectedPoi,
    tool,
    pickingAccess,
    updateZone,
    updatePath,
    moveZoneGroup,
    setAccessPoint,
    setPois,
    markDirty,
  ]);

  const layerItems = useMemo(() => {
    const items: { kind: 'zone' | 'path' | 'poi'; id: string; label: string; group: string }[] = [];
    for (const f of zones.features) {
      items.push({
        kind: 'zone',
        id: f.properties.id,
        label: f.properties.name,
        group: ZONE_TYPE_LABELS[f.properties.zoneType] ?? 'Зона',
      });
    }
    for (const f of paths.features) {
      items.push({
        kind: 'path',
        id: f.properties.id,
        label: f.properties.name ?? f.properties.id,
        group: PATH_KIND_LABELS[f.properties.pathKind ?? 'road'],
      });
    }
    for (const f of pois.features)
      items.push({
        kind: 'poi',
        id: f.properties.id,
        label: f.properties.name,
        group: POI_CATEGORIES[f.properties.category],
      });
    return items;
  }, [zones, paths, pois]);

  const [layerQuery, setLayerQuery] = useState('');
  const [layerKind, setLayerKind] = useState<(typeof layerFilters)[number][0]>('all');
  const hasDraft = draftCoords.length > 0;
  const minPoints = tool === 'polygon' ? 3 : 2;
  const showProperties =
    !preview && !checkingRoute && Boolean(selectedZone || selectedPath || selectedPoi);
  const editSelection = !preview && !checkingRoute;
  const showInspector = showProperties || checkingRoute;
  // Skip the hundreds of list rows while editing fields or testing a route.
  const visibleLayers = view === 'model' || showInspector
    ? []
    : layerItems.filter(
        (item) =>
          (layerKind === 'all' || layerKind === item.kind) &&
          matchesAdminSearch(layerQuery, item.label, item.group),
      );

  function toggleRoute(open: boolean) {
    chooseTool('select');
    if (open && selectedPath) setSelection(null);
    setCheckingRoute(open);
    if (!open) setRoutes(undefined);
  }

  const toolbar = (
    <>
      <div className="map-view-toolbar">
        <div className="map-mode-switch" role="group" aria-label="Режим карты">
          <button
            type="button"
            aria-pressed={view === 'model'}
            onClick={() => {
              setView('model');
              setPickingAccess(false);
            }}
          >
            <Box size={16} aria-hidden /> 3D-редактор
          </button>
          <button type="button" aria-pressed={!preview} onClick={() => setView('edit')}>
            <Pencil size={15} aria-hidden /> Редактор 2D
          </button>
          <button
            type="button"
            aria-pressed={view === 'plan'}
            onClick={() => {
              setView('plan');
              setPickingAccess(false);
            }}
          >
            <Layers size={16} aria-hidden /> Схема
          </button>
          <button
            type="button"
            aria-pressed={view === 'visitor'}
            onClick={() => {
              setView('visitor');
              setPickingAccess(false);
            }}
          >
            <Eye size={16} aria-hidden /> Вид гостей 3D
          </button>
        </div>
        <div className="map-shortcuts">
          <button type="button" onClick={() => openSection('map-overlay')}>
            <ImageIcon size={16} aria-hidden /> Подложка
          </button>
          <button type="button" onClick={() => openSection('map-settings')}>
            <Settings2 size={16} aria-hidden /> Настройки
          </button>
          <a
            href={process.env.NODE_ENV === 'development' ? 'https://uletayapp.ru/map' : '/map'}
            target="_blank"
            rel="noreferrer"
          >
            Карта на сайте <ExternalLink size={14} aria-hidden />
          </a>
        </div>
      </div>
      {notice && (
        <div role="alert" className="notice error">
          {notice}
          <button type="button" className="map-icon" aria-label="Закрыть" onClick={() => setNotice('')}>
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
      <div className="map-draw-toolbar" hidden={preview}>
        <div className="map-tools" role="group" aria-label="Инструменты рисования">
          {tools.map(([id, label, Icon], index) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              title={label + ' (' + (index + 1) + ')'}
              disabled={hasDraft && tool !== id}
              onClick={() => {
                if (tool !== id) chooseTool(id);
              }}
            >
              <Icon size={16} aria-hidden /> {label}
            </button>
          ))}
        </div>
        <div className="map-history">
          <button
            type="button"
            className="map-icon"
            title="Отменить (Ctrl+Z)"
            aria-label="Отменить"
            disabled={!canUndo && !hasDraft}
            onClick={() => {
              if (hasDraft) setDraftCoords((prev) => prev.slice(0, -1));
              else {
                undo();
                markDirty();
              }
            }}
          >
            <Undo2 size={17} aria-hidden />
          </button>
          <button
            type="button"
            className="map-icon"
            title="Повторить (Ctrl+Y)"
            aria-label="Повторить"
            disabled={!canRedo || hasDraft}
            onClick={() => {
              redo();
              markDirty();
            }}
          >
            <Redo2 size={17} aria-hidden />
          </button>
          <button
            type="button"
            className="map-icon"
            title="Как редактировать карту"
            aria-label="Как редактировать карту"
            aria-expanded={help}
            aria-controls="map-help"
            onClick={() => setHelp(!help)}
          >
            <CircleHelp size={17} aria-hidden />
          </button>
        </div>
      </div>
      <div className="map-editor-help" id="map-help" hidden={preview || !help}>
        <p>
          Для здания выберите прямоугольник, для дорожки или забора — линию. Полигоном можно обвести
          любую зону.
        </p>
        <p>Жёлтый маркер перемещает объект, синие меняют форму, зелёный задаёт вход для маршрута.</p>
        <p>
          <kbd>1–5</kbd> Инструменты <kbd>Enter</kbd> Завершить <kbd>Esc</kbd> Снять выбор <kbd>Del</kbd>{' '}
          Удалить
        </p>
      </div>
      {!preview && tool !== 'select' && (
        <div className="map-draw-context">
          {tool === 'rect' || tool === 'polygon' ? (
            <label className="map-draw-preset">
              Тип зоны
              <select
                value={newZoneType}
                onChange={(e) => setNewZoneType(e.target.value as MapZoneType)}
              >
                {Object.entries(ZONE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {tool === 'line' ? (
            <label className="map-draw-preset">
              Тип линии
              <select
                value={newPathKind ?? 'road'}
                onChange={(e) => setNewPathKind(e.target.value as MapPathProperties['pathKind'])}
              >
                {Object.entries(PATH_KIND_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {(tool === 'line' || tool === 'polygon') && (
            <>
              <span className="hint" role="status">
                Вершин {draftCoords.length}
                {draftCoords.length < minPoints ? ' из ' + minPoints : ''}
              </span>
              {hasDraft && (
                <button
                  type="button"
                  className="btn-secondary btn-mini"
                  onClick={() => setDraftCoords((prev) => prev.slice(0, -1))}
                >
                  Убрать вершину
                </button>
              )}
              <button
                type="button"
                className="btn-primary btn-mini"
                disabled={draftCoords.length < minPoints}
                onClick={finishDraft}
                title="Завершить (Enter)"
              >
                <Check size={15} aria-hidden /> Завершить
              </button>
            </>
          )}
          <button type="button" className="btn-secondary btn-mini" onClick={() => chooseTool('select')}>
            Отменить
          </button>
        </div>
      )}
    </>
  );

  const workspace =
    view === 'model' ? (
      <div className="map-model-workspace">
        <VenueObjectEditor
          config={config}
          zones={zones}
          paths={paths}
          pois={pois}
          objects={objects}
          onChange={changeObjects}
          undo={undo}
          redo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      </div>
    ) : (
      <div className="map-draw-layout">
        <div className="map-draw-main">
          {view === 'visitor' ? (
            <AdminVenuePreview
              config={config}
              objects={objects}
              zones={zones}
              paths={paths}
              pois={pois}
              selection={selection}
              routes={routes}
              onSelect={hasDraft ? undefined : selectObject}
            />
          ) : (
            <AdminMapCanvas
              config={config}
              zones={zones}
              paths={paths}
              pois={pois}
              overlay={preview || showOverlay ? overlay : undefined}
              selection={selection}
              handles={editSelection ? handles : undefined}
              rotationControl={
                !editSelection
                  ? undefined
                  : selectedZone
                    ? {
                        coordinate: featureCenter(selectedZone),
                        onRotate: (angle) => rotateZoneGroup(selectedZone, angle),
                      }
                    : selectedPath
                      ? {
                          coordinate: featureCenter(selectedPath),
                          onRotate: (angle) =>
                            updatePath(selectedPath.properties.id, (path) => {
                              const center = featureCenter(path);
                              return {
                                ...path,
                                geometry: {
                                  ...path.geometry,
                                  coordinates: path.geometry.coordinates.map((point) =>
                                    transformCoordinate(point, center, angle),
                                  ),
                                },
                              };
                            }),
                        }
                      : undefined
              }
              draft={draftCoords}
              drawing={tool !== 'select' || pickingAccess}
              helpers={helpers}
              preview={preview}
              focus={focus}
              routes={routes}
              onClick={(coordinate, hit) => {
                editorRef.current?.focus({ preventScroll: true });
                setNotice('');
                if (checkingRoute && hit?.kind === 'path') return;
                if (pickingAccess) {
                  setAccessPoint(coordinate);
                } else if (tool !== 'select') handleMapClick(coordinate);
                else setSelection(hit);
              }}
            />
          )}
          <p className="map-canvas-hint" role="status">
            {checkingRoute && preview
              ? 'Выберите начало и конец маршрута в списках в разделе «Проверка маршрута».'
              : checkingRoute
                ? 'Выберите на карте зону или точку, чтобы проверить путь от входа.'
                : view === 'visitor'
                  ? 'Здесь видны все правки. Гости увидят их после сохранения карты.'
                  : preview
                    ? 'Схема показывает границы зон, высоту зданий и дорожки. Для просмотра модели выберите «Вид гостей 3D».'
                    : pickingAccess
                      ? 'Укажите вход рядом с дорожкой. Нажмите Esc, чтобы отменить.'
                      : tool === 'select'
                        ? showProperties
                          ? 'Перетащите жёлтый маркер, чтобы переместить объект.'
                          : 'Выберите объект на карте или в списке, чтобы изменить его.'
                        : tool === 'rect'
                          ? 'Нажмите на карту, чтобы поставить прямоугольник. Размер можно изменить в свойствах.'
                          : tool === 'poi'
                            ? 'Нажмите на карту, чтобы добавить точку.'
                            : 'Отметьте вершины на карте и нажмите «Завершить».'}
          </p>
          {!preview && (
            <div className="map-layer-options">
              <label>
                <input
                  type="checkbox"
                  checked={helpers}
                  onChange={(e) => setHelpers(e.target.checked)}
                />
                Служебные линии и закрытые зоны
              </label>
              {overlay && (
                <label>
                  <input
                    type="checkbox"
                    checked={showOverlay}
                    onChange={(e) => setShowOverlay(e.target.checked)}
                  />
                  Схема территории
                </label>
              )}
            </div>
          )}
        </div>

        <aside className="map-draw-sidebar" aria-label="Объекты и маршруты">
          <div className="map-sidebar-header">
            {showInspector ? (
              <button
                type="button"
                className="map-back"
                onClick={() => {
                  if (checkingRoute) toggleRoute(false);
                  else {
                    setSelection(null);
                    setPickingAccess(false);
                    setNotice('');
                  }
                }}
              >
                <ArrowLeft size={16} aria-hidden />
                {checkingRoute && !preview && (selectedZone || selectedPoi)
                  ? 'К объекту'
                  : 'Все объекты'}
              </button>
            ) : (
              <h3>
                Объекты
                <span>
                  {visibleLayers.length === layerItems.length
                    ? layerItems.length
                    : visibleLayers.length + ' из ' + layerItems.length}
                </span>
              </h3>
            )}
            {!checkingRoute && (
              <button
                type="button"
                className="map-check-route"
                title="Проверить маршрут"
                aria-label="Проверить маршрут"
                disabled={hasDraft}
                onClick={() => toggleRoute(true)}
              >
                <Route size={15} aria-hidden /> Маршрут
              </button>
            )}
          </div>
          <div className="map-object-list" hidden={showInspector}>
            <label className="map-layer-search">
              <Search size={15} aria-hidden />
              <input
                type="search"
                value={layerQuery}
                onChange={(event) => setLayerQuery(event.target.value)}
                aria-label="Найти объект"
                placeholder="Название или тип"
              />
            </label>
            <div className="map-layer-filters" role="group" aria-label="Тип объектов">
              {layerFilters.map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={kind === layerKind}
                  onClick={() => setLayerKind(kind)}
                >
                  {label}
                </button>
              ))}
            </div>
            <ul className="map-layer-list">
              {visibleLayers.length === 0 ? (
                <li className="map-layer-empty">
                  {layerItems.length ? 'Ничего не найдено' : 'Добавьте первый объект на карте.'}
                  {Boolean(layerQuery || layerKind !== 'all') && (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setLayerQuery('');
                        setLayerKind('all');
                      }}
                    >
                      Сбросить фильтры
                    </button>
                  )}
                </li>
              ) : (
                visibleLayers.map((item) => {
                  const active = activeSelection?.kind === item.kind && activeSelection.id === item.id;
                  const Icon = layerIcons[item.kind];
                  return (
                    <li key={item.kind + '-' + item.id}>
                      <button
                        type="button"
                        className={active ? 'map-layer-item active' : 'map-layer-item'}
                        aria-pressed={active}
                        disabled={hasDraft}
                        onClick={() => selectObject(item.kind, item.id)}
                      >
                        <span className={'map-object-icon is-' + item.kind}>
                          <Icon size={15} aria-hidden />
                        </span>
                        <span className="map-layer-name" title={item.label}>
                          {item.label || 'Без названия'}
                        </span>
                        <span className="map-layer-kind">{item.group}</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
          {checkingRoute && (
            <MapOperationsEditor
              zones={zones}
              paths={paths}
              pois={pois}
              selection={selection}
              onSelect={selectObject}
              onRoute={setRoutes}
            />
          )}
          {showProperties && (
            <div className="map-inspector" key={selection?.id}>
              {selectedZone ? (
                <div className="map-draw-props">
                  <h3>{selectedZone.properties.name || 'Новая зона'}</h3>
                  <div className="grid">
                    <label>
                      Название
                      <input
                        value={selectedZone.properties.name}
                        onChange={(e) =>
                          updateZone(selectedZone.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, name: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Тип
                      <select
                        value={selectedZone.properties.zoneType}
                        onChange={(e) =>
                          updateZone(selectedZone.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, zoneType: e.target.value as MapZoneType },
                          }))
                        }
                      >
                        {Object.entries(ZONE_TYPE_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Цвет объекта
                      <input
                        type="color"
                        value={selectedZone.properties.fillColor}
                        onChange={(e) =>
                          updateZone(selectedZone.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, fillColor: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Непрозрачность · {Math.round((selectedZone.properties.fillOpacity ?? 1) * 100)}%
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={selectedZone.properties.fillOpacity ?? 1}
                        onChange={(e) =>
                          updateZone(selectedZone.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, fillOpacity: Number(e.target.value) },
                          }))
                        }
                      />
                    </label>
                    <p className="hint">
                      Высота в 3D зависит от типа объекта и сейчас составляет{' '}
                      {buildingHeight(selectedZone.properties)} м.
                    </p>
                    <label className="map-draw-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedZone.properties.accessRestricted === true}
                        onChange={(e) =>
                          updateZone(selectedZone.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, accessRestricted: e.target.checked },
                          }))
                        }
                      />
                      Закрыто для посетителей
                    </label>
                  </div>
                  <details className="map-zone-image-controls">
                    <summary>Изображение на объекте</summary>
                    <div className="map-zone-image-row">
                      <label className="file-label">
                        PNG, JPEG или WebP
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={zoneImageUploading}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.currentTarget.value = '';
                            if (file) void uploadZoneFillImage(selectedZone.properties.id, file);
                          }}
                        />
                      </label>
                      {selectedZone.properties.fillImageUrl ? (
                        <button
                          type="button"
                          className="link-button danger"
                          onClick={() =>
                            updateZone(selectedZone.properties.id, (f) => ({
                              ...f,
                              properties: {
                                ...f.properties,
                                fillImageUrl: undefined,
                                fillImageOpacity: undefined,
                                fillImageRotation: undefined,
                              },
                            }))
                          }
                        >
                          Удалить фон
                        </button>
                      ) : null}
                    </div>
                    {selectedZone.properties.fillImageUrl ? (
                      <>
                        <img
                          src={selectedZone.properties.fillImageUrl}
                          alt="Превью фона зоны"
                          className="map-zone-image-preview"
                        />
                        <label>
                          Непрозрачность фона ·{' '}
                          {Math.round((selectedZone.properties.fillImageOpacity ?? 0.92) * 100)}%
                          <input
                            type="range"
                            min={0.2}
                            max={1}
                            step={0.05}
                            value={selectedZone.properties.fillImageOpacity ?? 0.92}
                            onChange={(e) =>
                              updateZone(selectedZone.properties.id, (f) => ({
                                ...f,
                                properties: {
                                  ...f.properties,
                                  fillImageOpacity: Number(e.target.value),
                                },
                              }))
                            }
                          />
                        </label>
                        <label>
                          Поворот картинки (°)
                          <input
                            type="number"
                            step="1"
                            value={Math.round(
                              selectedZone.properties.fillImageRotation ??
                                polygonLabelLayout(selectedZone).rotation,
                            )}
                            onChange={(e) =>
                              updateZone(selectedZone.properties.id, (f) => ({
                                ...f,
                                properties: {
                                  ...f.properties,
                                  fillImageRotation: clamp(Number(e.target.value), -180, 180),
                                },
                              }))
                            }
                          />
                        </label>
                      </>
                    ) : (
                      <p className="hint">
                        Изображение размещается поверх объекта. Его поворот и прозрачность можно
                        настроить.
                      </p>
                    )}
                  </details>
                  <div className="map-transform-tools">
                    <span className="hint">Сдвиг на метр</span>
                    {(
                      [
                        [1, 0, '↑ 1 м'],
                        [0, -1, '← 1 м'],
                        [-1, 0, '↓ 1 м'],
                        [0, 1, '→ 1 м'],
                      ] as const
                    ).map(([north, east, label]) => (
                      <button
                        key={label}
                        type="button"
                        className="btn-secondary btn-mini"
                        onClick={() => {
                          const center = featureCenter(selectedZone),
                            next = nudgeLatLng(center[1], center[0], north, east);
                          moveZoneGroup(selectedZone.properties.id, [
                            next.lng - center[0],
                            next.lat - center[1],
                          ]);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {layout ? (
                    <div className="overlay-controls">
                      <label>
                        Ширина (м)
                        <input
                          type="number"
                          value={Math.round(layout.widthMeters)}
                          onChange={(e) => {
                            const widthMeters = clamp(Number(e.target.value), 2, 2500);
                            const nextLayout = { ...layout, widthMeters };
                            updateZone(selectedZone.properties.id, (f) => ({
                              ...f,
                              properties: { ...f.properties, layout: nextLayout },
                              geometry: rectToPolygon(nextLayout),
                            }));
                          }}
                        />
                      </label>
                      <label>
                        Длина (м)
                        <input
                          type="number"
                          value={Math.round(layout.heightMeters)}
                          onChange={(e) => {
                            const heightMeters = clamp(Number(e.target.value), 2, 2500);
                            const nextLayout = { ...layout, heightMeters };
                            updateZone(selectedZone.properties.id, (f) => ({
                              ...f,
                              properties: { ...f.properties, layout: nextLayout },
                              geometry: rectToPolygon(nextLayout),
                            }));
                          }}
                        />
                      </label>
                      <label>
                        Поворот (°)
                        <input
                          type="number"
                          step="0.1"
                          value={layout.rotation}
                          onChange={(e) => {
                            const rotation = clamp(Number(e.target.value), -180, 180);
                            const nextLayout = { ...layout, rotation };
                            updateZone(selectedZone.properties.id, (f) => ({
                              ...f,
                              properties: { ...f.properties, layout: nextLayout },
                              geometry: rectToPolygon(nextLayout),
                            }));
                          }}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="map-transform-tools">
                      <span className="hint">Поворот и масштаб</span>
                      <button
                        type="button"
                        className="btn-secondary btn-mini"
                        onClick={() => rotateZoneGroup(selectedZone, 5, 1)}
                      >
                        ↶ 5°
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-mini"
                        onClick={() => rotateZoneGroup(selectedZone, -5, 1)}
                      >
                        ↷ 5°
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-mini"
                        onClick={() => rotateZoneGroup(selectedZone, 0, 0.95)}
                      >
                        Уменьшить на 5%
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-mini"
                        onClick={() => rotateZoneGroup(selectedZone, 0, 1.05)}
                      >
                        Увеличить на 5%
                      </button>
                    </div>
                  )}
                </div>
              ) : null}

              {selectedPath ? (
                <div className="map-draw-props">
                  <h3>{selectedPath.properties.name || 'Линия'}</h3>
                  <div className="grid">
                    <label>
                      Название
                      <input
                        value={selectedPath.properties.name ?? ''}
                        onChange={(e) =>
                          updatePath(selectedPath.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, name: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Тип
                      <select
                        value={selectedPath.properties.pathKind ?? 'road'}
                        onChange={(e) =>
                          updatePath(selectedPath.properties.id, (f) => ({
                            ...f,
                            properties: {
                              ...f.properties,
                              pathKind: e.target.value as MapPathProperties['pathKind'],
                            },
                          }))
                        }
                      >
                        {Object.entries(PATH_KIND_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="map-draw-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedPath.properties.routingOnly === true}
                        onChange={(e) =>
                          updatePath(selectedPath.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, routingOnly: e.target.checked },
                          }))
                        }
                      />
                      Только для навигации (не рисовать дорогу)
                    </label>
                    <label className="map-draw-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedPath.properties.closed === true}
                        onChange={(e) =>
                          updatePath(selectedPath.properties.id, (f) => ({
                            ...f,
                            properties: { ...f.properties, closed: e.target.checked },
                          }))
                        }
                      />
                      Временно закрыта для маршрутов
                    </label>
                  </div>
                </div>
              ) : null}

              {selectedPoi && (
                <div className="map-draw-props">
                  <h3>{selectedPoi.properties.name || 'Новая точка'}</h3>
                  <div className="grid">
                    <label>
                      Название точки
                      <input
                        value={selectedPoi.properties.name}
                        onChange={(e) => {
                          setPois((prev) => ({
                            ...prev,
                            features: prev.features.map((f) =>
                              f.properties.id === selectedPoi.properties.id
                                ? { ...f, properties: { ...f.properties, name: e.target.value } }
                                : f,
                            ),
                          }));
                          markDirty();
                        }}
                      />
                    </label>
                    <label>
                      Категория точки
                      <select
                        value={selectedPoi.properties.category}
                        onChange={(e) => {
                          setPois((prev) => ({
                            ...prev,
                            features: prev.features.map((f) =>
                              f.properties.id === selectedPoi.properties.id
                                ? {
                                    ...f,
                                    properties: {
                                      ...f.properties,
                                      category: e.target.value as typeof f.properties.category,
                                    },
                                  }
                                : f,
                            ),
                          }));
                          markDirty();
                        }}
                      >
                        {Object.entries(POI_CATEGORIES).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Статус точки
                      <select
                        value={selectedPoi.properties.status ?? 'unknown'}
                        onChange={(e) => {
                          setPois((prev) => ({
                            ...prev,
                            features: prev.features.map((f) =>
                              f.properties.id === selectedPoi.properties.id
                                ? {
                                    ...f,
                                    properties: {
                                      ...f.properties,
                                      status: e.target.value as typeof f.properties.status,
                                    },
                                  }
                                : f,
                            ),
                          }));
                          markDirty();
                        }}
                      >
                        <option value="open">Открыто</option>
                        <option value="closed">Закрыто</option>
                        <option value="unknown">Не указан</option>
                      </select>
                    </label>
                    {(['lng', 'lat'] as const).map((axis, index) => (
                      <label key={axis}>
                        {axis === 'lng' ? 'Долгота точки' : 'Широта точки'}
                        <input
                          type="number"
                          step="0.000001"
                          value={Number(selectedPoi.geometry.coordinates[index].toFixed(6))}
                          onChange={(e) => {
                            const value = Number(e.target.value);
                            if (!Number.isFinite(value) || Math.abs(value) > (axis === 'lng' ? 180 : 85))
                              return;
                            setPois((prev) => ({
                              ...prev,
                              features: prev.features.map((f) =>
                                f.properties.id === selectedPoi.properties.id
                                  ? {
                                      ...f,
                                      geometry: {
                                        type: 'Point',
                                        coordinates: f.geometry.coordinates.map((v, i) =>
                                          i === index ? value : v,
                                        ),
                                      },
                                    }
                                  : f,
                              ),
                            }));
                            markDirty();
                          }}
                        />
                      </label>
                    ))}
                    {selectedPoi.properties.sourceZoneId && (
                      <p className="hint">
                        Эта точка связана со зданием.{' '}
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => selectObject('zone', selectedPoi.properties.sourceZoneId!)}
                        >
                          Открыть здание
                        </button>
                        . На карте гостей отображается здание без дублирующей метки.
                      </p>
                    )}
                  </div>
                </div>
              )}
              {(selectedZone || selectedPoi) && (
                <div className="map-access-controls">
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-pressed={pickingAccess}
                    onClick={() => setPickingAccess((v) => !v)}
                  >
                    {pickingAccess ? 'Отменить выбор входа' : 'Указать вход на карте'}
                  </button>
                  <span className="hint">Маршрут для гостей закончится у этого входа.</span>
                </div>
              )}
              <div className="map-object-actions">
                <button type="button" className="btn-secondary btn-mini" onClick={duplicateSelection}>
                  <Copy size={15} aria-hidden /> Дублировать
                </button>
                <button
                  type="button"
                  className="link-button danger"
                  title="Удалить (Del)"
                  onClick={deleteSelection}
                >
                  <Trash2 size={15} aria-hidden /> Удалить
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    );

  return (
    <div ref={editorRef} className="panel map-draw-editor" tabIndex={-1}>
      <MapLeaveGuard dirty={(dirty || hasDraft) && !submitted} />
      {toolbar}
      {workspace}
      <form
        action={async (formData) => {
          setSubmitted(true);
          try {
            await saveAction(formData);
          } finally {
            setSubmitted(false);
          }
        }}
        className="map-draw-save"
      >
        <input type="hidden" name="mapZones" value={zonesJson} />
        <input type="hidden" name="mapPaths" value={pathsJson} />
        <input type="hidden" name="mapPois" value={poisJson} />
        <input type="hidden" name="venueObjects" value={objectsJson} />
        <div className="map-totals">
          {view === 'model' ? (
            <span>
              <Box size={15} aria-hidden /> 3D-объекты с правками <b>{Object.keys(objects).length}</b>
            </span>
          ) : (
            <>
              <span>
                <Pentagon size={15} aria-hidden /> Зоны <b>{zones.features.length}</b>
              </span>
              <span>
                <Waypoints size={15} aria-hidden /> Линии <b>{paths.features.length}</b>
              </span>
              <span>
                <MapPin size={15} aria-hidden /> Точки <b>{pois.features.length}</b>
              </span>
            </>
          )}
        </div>
        <span className="map-save-state" role="status">
          {zoneImageUploading ? (
            'Загружаем изображение…'
          ) : hasDraft ? (
            'Завершите фигуру в редакторе 2D'
          ) : dirty ? (
            'Есть изменения'
          ) : (
            <>
              <CircleCheck size={15} aria-hidden /> Нет изменений
            </>
          )}
        </span>
        {dirty && !hasDraft && !zoneImageUploading ? (
          <SubmitButton>
            <Save size={16} aria-hidden /> Сохранить карту
          </SubmitButton>
        ) : (
          <button type="button" className="btn-primary" disabled>
            <Save size={16} aria-hidden /> Сохранить карту
          </button>
        )}
        <ContentRevision />
      </form>
    </div>
  );
}
