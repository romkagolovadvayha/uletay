import type { FestivalMapViewProps } from './types';
import type { LatLng } from '../../types/map';
import { filterPoiFeatures, filterZoneFeatures } from '../../utils/map/layerStyles';
import { buildMapPlaceMarkers } from '../../utils/map/placeMarkers';
import { siteLabelCenter } from './siteLabelCenter';
import { toSite } from './siteProjection';

type Point = [number, number];
const rounded = ([x,z]: Point): Point => [Math.round(x*100)/100, Math.round(z*100)/100];
export const sitePoint = ([lng, lat]: number[]) => rounded(toSite(lng,lat));
export const onPlan = ([x,z]: Point) => x >= -100 && x <= 1140 && z >= -160 && z <= 1390;
const stageId = (name: string) => /рен/i.test(name) ? 'ren-tv' : /юж/i.test(name) ? 'south' : /запад/i.test(name) ? 'west' : undefined;

// Long segments bend when they cross calibration triangles. Densify the line
// before projecting to avoid a shortcut through an obstacle on the model.
export function siteLine(points: number[][]) {
  const result: Point[] = [];
  points.forEach(([lng,lat],i) => {
    if (i) {
      const [a,b] = points[i-1];
      const n = Math.min(150,Math.ceil(Math.hypot((lng-a)*61300,(lat-b)*111300)/6));
      for (let j=1;j<n;j++) result.push(sitePoint([a+(lng-a)*j/n,b+(lat-b)*j/n]));
    }
    result.push(sitePoint([lng,lat]));
  });
  return result;
}

type Source = Pick<FestivalMapViewProps, 'zones'|'pois'|'paths'|'filter'>;

// Only display geometry crosses the WebView boundary. Routes, access rights,
// searches and the original feature objects stay in the host application.
export function buildSiteData({zones,pois,filter}: Source) {
  const matching = filterPoiFeatures(pois?.features ?? [],filter);
  const ids = new Set(filterZoneFeatures(zones?.features ?? [],filter).map(z=>z.properties.id));
  for (const f of matching) if (f.properties.sourceZoneId) ids.add(f.properties.sourceZoneId);
  const visible = (zones?.features ?? []).filter(z=>ids.has(z.properties.id) && z.properties.zoneType!=='fence');
  const byId = new Map(visible.map(zone=>[zone.properties.id,zone]));
  const markers = buildMapPlaceMarkers(visible,matching,undefined,undefined,siteLabelCenter);
  const places = markers.map(m=>{
    const zone = m.kind === 'zone' ? byId.get(m.id) : undefined;
    const p = zone?.properties;
    const stage = m.icon === 'stage' ? stageId(m.name) : undefined;
    const number = p?.bookingNumber?.toString() || p?.markerLabel || (m.isPitch ? m.glyph : undefined);
    const [x,z] = sitePoint(m.coordinates);
    const parts = zone ? [zone.geometry,...(p?.geometryParts ?? [])].map(g=>g.coordinates.map(ring=>
      m.isPitch ? ring.map(sitePoint) : siteLine(ring))) : [];
    return {
      id:m.id,kind:m.kind,name:m.name,x,z,stage,number,group:p?.bookingGroup,parts,area:m.isArea,
      category:p?.zoneType ?? m.icon,icon:m.icon, glyph:m.glyph, color:m.color,
      restricted:p?.accessRestricted, hidden:p?.showLabel===false,
      priority:m.priority,
    };
  });
  // The parent of a numbered area can be split into many strips; its label
  // belongs at the centre of the whole area, not the first strip.
  for (const parent of places.filter(p=>p.category==='autocamp' && !p.number)) {
    const pitches = places.filter(p=>p.number && byId.get(p.id)?.properties.parentZoneId===parent.id);
    if (pitches.length) {
      parent.x = pitches.reduce((s,p)=>s+p.x,0)/pitches.length;
      parent.z = pitches.reduce((s,p)=>s+p.z,0)/pitches.length;
    }
  }
  // Roads and fences live in the walking graph. The model already has the physical
  // streets and fences, so it only needs the actively requested route.
  return { places, filter };
}

export function locateOnPlan(coordinate?:LatLng|null) {
  if (!coordinate || !Number.isFinite(coordinate.lat) || !Number.isFinite(coordinate.lng)) return null;
  const point = sitePoint([coordinate.lng,coordinate.lat]);
  return onPlan(point) ? point : null;
}

export function siteRoutes(segments: FestivalMapViewProps['routeSegments']) {
  return (segments ?? []).flatMap(segment=>{
    // An approach from outside the site belongs in the road navigator.
    if (segment.kind==='external') return [];
    const points = siteLine(segment.coordinates).filter(onPlan);
    return points.length<2 ? [] : [{kind:segment.kind,points}];
  });
}
