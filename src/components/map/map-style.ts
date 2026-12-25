import type { StyleSpecification } from 'maplibre-gl';

export const MAP_FONT = 'Noto Sans Regular';
export const MAP_MIN_ZOOM = 3;
export const MAP_MAX_ZOOM = 21;

// The editor supplies the ground, paths and objects as local GeoJSON. Without
// a glyphs URL MapLibre GL JS draws labels using the browser's own fonts.
export function festivalMapStyle(options: { offline?: boolean; glyphs?: string; dark?: boolean } = {}): StyleSpecification {
  const ground = options.dark ? '#151719' : '#E6E7DF';
  const bundledFont = '/map-fonts/noto-v1/{fontstack}/{range}.pbf';
  return {
    version: 8,
    name: 'Улетай — схема площадки',
    light: { anchor: 'viewport', color: '#FFFFFF', intensity: .32, position: [1.5, 210, 35] },
    ...(options.glyphs === bundledFont ? { glyphs: bundledFont } : {}),
    sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': ground } }],
  };
}
