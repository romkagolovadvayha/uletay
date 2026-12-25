import { redirect } from 'next/navigation';
import { getAppData, validateVenueObjects } from '@/lib/app-data';
import { saveUploadedMapScheme } from '@/lib/upload';
import type { MapPathsGeoJson, MapPoisGeoJson, MapZonesGeoJson } from '@/types';
import { defaultOverlayFromBounds } from '@/lib/map-overlay-georef';
import { uploadErrorMessage, saveAdminSnapshot } from './snapshot';

function parseGeoJson<T>(raw: FormDataEntryValue | null, label: string): T {
  try {
    return JSON.parse(String(raw ?? '')) as T;
  } catch {
    redirect('/admin?tab=map&error=' + encodeURIComponent(`Некорректный JSON: ${label}`));
    throw new Error('unreachable');
  }
}

export async function saveMapConfig(formData: FormData) {
  const data = await getAppData();
  const existing = data.festivalMap;

  const swLat = String(formData.get('swLat') ?? '').trim();
  const swLng = String(formData.get('swLng') ?? '').trim();
  const neLat = String(formData.get('neLat') ?? '').trim();
  const neLng = String(formData.get('neLng') ?? '').trim();

  const center = {
    lat: Number(formData.get('centerLat') ?? existing?.center.lat ?? 56.606975),
    lng: Number(formData.get('centerLng') ?? existing?.center.lng ?? 53.622461),
  };

  const territoryBounds =
    swLat && swLng && neLat && neLng
      ? {
          sw: { lat: Number(swLat), lng: Number(swLng) },
          ne: { lat: Number(neLat), lng: Number(neLng) },
        }
      : existing?.territoryBounds;

  data.festivalMap = {
    ...existing,
    enabled: formData.get('enabled') === '1',
    defaultZoom: Number(formData.get('defaultZoom') ?? existing?.defaultZoom ?? 14),
    center,
    ...(territoryBounds ? { territoryBounds } : {}),
  };

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}

export async function uploadMapScheme(formData: FormData) {
  const data = await getAppData();
  const file = formData.get('file');

  if (!(file instanceof File) || file.size === 0) {
    redirect('/admin?tab=map&error=' + encodeURIComponent('Выберите PNG/JPEG файл'));
  }

  let uploaded: { url: string; width: number; height: number };
  try {
    uploaded = await saveUploadedMapScheme(file);
  } catch (error) {
    redirect('/admin?tab=map&error=' + encodeURIComponent(uploadErrorMessage(error)));
  }

  const existingMap = data.festivalMap;
  const center = existingMap?.center ?? { lat: 56.606975, lng: 53.622461 };
  const aspectRatio = uploaded.height / uploaded.width;
  const prev = existingMap?.adminOverlay;

  const adminOverlay = prev
    ? {
        ...prev,
        imageUrl: uploaded.url,
        aspectRatio,
      }
    : defaultOverlayFromBounds(
        uploaded.url,
        center,
        existingMap?.territoryBounds,
        aspectRatio,
      );

  data.festivalMap = {
    ...existingMap,
    enabled: existingMap?.enabled ?? true,
    defaultZoom: existingMap?.defaultZoom ?? 14,
    center,
    adminOverlay,
  };

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}

export async function saveMapOverlayGeoref(formData: FormData) {
  const data = await getAppData();
  const existing = data.festivalMap?.adminOverlay;

  if (!existing?.imageUrl) {
    redirect('/admin?tab=map&error=' + encodeURIComponent('Сначала загрузите схему'));
  }

  const centerLat = Number(formData.get('centerLat'));
  const centerLng = Number(formData.get('centerLng'));
  const widthMeters = Number(formData.get('widthMeters'));
  const aspectRatio = Number(formData.get('aspectRatio'));
  const rotation = Number(formData.get('rotation'));
  const opacity = Number(formData.get('opacity'));

  if (
    !Number.isFinite(centerLat) ||
    !Number.isFinite(centerLng) ||
    !Number.isFinite(widthMeters) ||
    widthMeters <= 0
  ) {
    redirect('/admin?tab=map&error=' + encodeURIComponent('Некорректные параметры привязки'));
  }

  data.festivalMap = {
    ...data.festivalMap,
    enabled: data.festivalMap?.enabled ?? true,
    defaultZoom: data.festivalMap?.defaultZoom ?? 14,
    center: data.festivalMap?.center ?? { lat: centerLat, lng: centerLng },
    adminOverlay: {
      imageUrl: existing.imageUrl,
      center: { lat: centerLat, lng: centerLng },
      widthMeters,
      aspectRatio: Number.isFinite(aspectRatio) ? aspectRatio : existing.aspectRatio ?? 0.72,
      rotation: Number.isFinite(rotation) ? rotation : 0,
      opacity: Number.isFinite(opacity) ? opacity : existing.opacity ?? 0.5,
    },
  };

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}

export async function removeMapScheme(formData: FormData) {
  const data = await getAppData();
  if (data.festivalMap) {
    const { adminOverlay: _removed, ...rest } = data.festivalMap;
    data.festivalMap = rest;
  }
  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}

export async function saveMapLayers(formData: FormData) {
  const data = await getAppData();

  data.mapZones = parseGeoJson<MapZonesGeoJson>(formData.get('mapZones'), 'зоны');
  data.mapPaths = parseGeoJson<MapPathsGeoJson>(formData.get('mapPaths'), 'дорожки');

  if (formData.has('mapPois')) data.mapPois = parseGeoJson<MapPoisGeoJson>(formData.get('mapPois'), 'точки карты');

  // Older clients submit only the geographic layers. Only an explicit empty
  // set resets all of the model edits, in the same revision as the layers.
  if (formData.has('venueObjects')) {
    const objects = parseGeoJson<unknown>(formData.get('venueObjects'), 'объекты 3D');
    if (!validateVenueObjects(objects)) {
      redirect('/admin?tab=map&error=' + encodeURIComponent('Проверьте параметры 3D-объектов.'));
    }
    if (Object.keys(objects).length) {
      data.festivalMap ??= { center: { lat: 56.606975, lng: 53.622461 }, defaultZoom: 14, enabled: true };
      data.festivalMap.venueObjects = objects;
    } else if (data.festivalMap) {
      delete data.festivalMap.venueObjects;
    }
  }

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}


export async function saveMapPois(formData: FormData) {
  const data = await getAppData();
  data.mapPois = parseGeoJson<MapPoisGeoJson>(formData.get('mapPois'), 'точки карты');
  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}

export async function saveMapGeoJson(formData: FormData) {
  const data = await getAppData();

  data.mapZones = parseGeoJson<MapZonesGeoJson>(formData.get('mapZones'), 'зоны');
  data.mapPaths = parseGeoJson<MapPathsGeoJson>(formData.get('mapPaths'), 'дорожки');
  data.mapPois = parseGeoJson<MapPoisGeoJson>(formData.get('mapPois'), 'точки карты');

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=map&ok=1');
}
