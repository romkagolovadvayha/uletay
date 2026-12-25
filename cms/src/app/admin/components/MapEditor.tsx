import { ContentRevision } from './ContentRevision';
import { Braces, ChevronDown, Settings2 } from 'lucide-react';
import { SubmitButton } from './EditorForm';
import { LazyMapPanel } from './LazyMapPanel';
import {
  removeMapSchemeAction,
  saveMapConfigAction,
  saveMapGeoJsonAction,
  saveMapLayersAction,
  saveMapOverlayGeorefAction,
  uploadMapSchemeAction,
} from '../actions';
import { MapDrawEditor } from './MapDrawEditor';
import { MapOverlayEditor } from './MapOverlayEditor';
import type {
  AppData,
  FestivalMapConfig,
  MapPathsGeoJson,
  MapPoisGeoJson,
  MapZonesGeoJson,
} from '@/types';

type Props = {
  data: AppData;
};

const emptyConfig: FestivalMapConfig = {
  center: { lat: 56.606975, lng: 53.622461 },
  defaultZoom: 14,
  enabled: true,
};

const emptyZones: MapZonesGeoJson = { type: 'FeatureCollection', features: [] };
const emptyPaths: MapPathsGeoJson = { type: 'FeatureCollection', features: [] };
const emptyPois: MapPoisGeoJson = { type: 'FeatureCollection', features: [] };

export function MapEditor({ data }: Props) {
  const config = data.festivalMap ?? emptyConfig;
  const zones = data.mapZones ?? emptyZones;
  const paths = data.mapPaths ?? emptyPaths;
  const pois = data.mapPois ?? emptyPois;

  const bounds = config.territoryBounds;

  return (
    <div className="map-workspace">
      <section id="map-objects" className="map-editor-section">
        <MapDrawEditor
          config={config}
          zones={zones}
          paths={paths}
          pois={pois}
          overlay={config.adminOverlay}
          saveAction={saveMapLayersAction}
        />
      </section>
      <LazyMapPanel hasOverlay={Boolean(config.adminOverlay?.imageUrl)}>
        <MapOverlayEditor
          config={config}
          zones={zones}
          paths={paths}
          overlay={config.adminOverlay}
          uploadAction={uploadMapSchemeAction}
          saveGeorefAction={saveMapOverlayGeorefAction}
          removeOverlayAction={removeMapSchemeAction}
        />
      </LazyMapPanel>
      <details id="map-settings" className="advanced-panel map-editor-section">
        <summary>
          <Settings2 size={18} aria-hidden />
          Настройки карты
          <span>{config.enabled ? 'Включена' : 'Выключена'}</span>
          <ChevronDown size={16} aria-hidden />
        </summary>
        <form action={saveMapConfigAction} className="map-settings-form">
          <ContentRevision />
          <div className="grid">
            <label>
              Показывать карту гостям
              <select name="enabled" defaultValue={config.enabled ? '1' : '0'}>
                <option value="1">Да</option>
                <option value="0">Нет</option>
              </select>
            </label>
            <label>
              Масштаб при открытии
              <input
                name="defaultZoom"
                type="number"
                defaultValue={config.defaultZoom}
                min={1}
                max={20}
              />
            </label>
            <label>
              Широта центра
              <input name="centerLat" type="number" step="0.000001" defaultValue={config.center.lat} />
            </label>
            <label>
              Долгота центра
              <input name="centerLng" type="number" step="0.000001" defaultValue={config.center.lng} />
            </label>
          </div>
          <h3>Границы территории</h3>
          <div className="grid">
            <label>
              Широта юго-западного угла
              <input name="swLat" type="number" step="0.000001" defaultValue={bounds?.sw.lat ?? ''} />
            </label>
            <label>
              Долгота юго-западного угла
              <input name="swLng" type="number" step="0.000001" defaultValue={bounds?.sw.lng ?? ''} />
            </label>
            <label>
              Широта северо-восточного угла
              <input name="neLat" type="number" step="0.000001" defaultValue={bounds?.ne.lat ?? ''} />
            </label>
            <label>
              Долгота северо-восточного угла
              <input name="neLng" type="number" step="0.000001" defaultValue={bounds?.ne.lng ?? ''} />
            </label>
          </div>
          <SubmitButton>Сохранить настройки</SubmitButton>
        </form>
      </details>
      <details id="map-geojson" className="advanced-panel map-editor-section">
        <summary>
          <Braces size={18} aria-hidden />
          Данные GeoJSON
          <span>Расширенный режим</span>
          <ChevronDown size={16} aria-hidden />
        </summary>
        <form action={saveMapGeoJsonAction} className="map-settings-form">
          <ContentRevision />
          <p className="hint">
            Здесь хранятся сохранённые слои карты. Указывайте долготу перед широтой. При сохранении вы
            замените все три слоя.
          </p>
          <label className="full">
            Зоны (Polygon)
            <textarea name="mapZones" rows={8} defaultValue={JSON.stringify(zones, null, 2)} />
          </label>
          <label className="full">
            Дорожки (LineString)
            <textarea name="mapPaths" rows={8} defaultValue={JSON.stringify(paths, null, 2)} />
          </label>
          <label className="full">
            Точки (Point)
            <textarea name="mapPois" rows={8} defaultValue={JSON.stringify(pois, null, 2)} />
          </label>
          <SubmitButton className="btn-secondary">Сохранить GeoJSON</SubmitButton>
        </form>
      </details>
    </div>
  );
}
