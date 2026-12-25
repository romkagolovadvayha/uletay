import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../theme/colors';
import { ios, webStyle } from '../../theme/ios';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { MotionPressable } from '../MotionPressable';
import type {
  LatLng,
  MapPoiProperties,
  MapPoisGeoJson,
  MapZoneProperties,
  MapZonesGeoJson,
} from '../../types/map';
import { getPoiIconName, getZoneIconName } from '../../utils/map/layerStyles';
import { matchesMapSearch } from '../../utils/map/visit';
import { poiCoordinate, zonePoiCategory } from '../../utils/map/poiData';
import { formatDistance, haversineMeters } from '../../utils/map/geo';
import { zoneTargetPoint } from '../../utils/map/zoneGeo';

type ZoneFeature = GeoJSON.Feature<GeoJSON.Polygon, MapZoneProperties>;
type PoiFeature = GeoJSON.Feature<GeoJSON.Point, MapPoiProperties>;

type Result = {
  id: string;
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  rank: number;
  distance?: number;
  closed?: boolean;
} & ({ kind: 'zone'; item: ZoneFeature } | { kind: 'poi'; item: PoiFeature });

type Props = {
  children?: React.ReactNode;
  zones?: MapZonesGeoJson;
  pois?: MapPoisGeoJson;
  origin?: LatLng | null;
  onSelectZone: (zone: ZoneFeature) => void;
  onSelectPoi: (poi: PoiFeature) => void;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
};

function normalize(value: string) {
  return value.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
}

function nameRank(name: string, term: string, stage: boolean) {
  const label = normalize(name);
  if (label === term || (stage && label.replace(/^сцена\s+|\s+сцена$/g, '').startsWith(term))) return 0;
  return label.startsWith(term) ? 2 : label.includes(term) ? 3 : 4;
}

// A plain number should open a pitch, never a random mention of a year
// in a description. Also accept "№ 7", "место 7" and both A/А keyboards.
function pitchQuery(query: string) {
  const match = query.match(/^(?:место\s*)?(?:автокемпинга?\s*)?№?\s*([aа]?)\s*0*(\d+)$/);
  return match && (match[1] ? 'a' : '') + match[2];
}

export function MapSearchPanel({ children, zones, pois, origin, onSelectZone, onSelectPoi, open, onOpen, onClose }: Props) {
  const [query, setQuery] = useState('');
  const input = useRef<TextInput>(null);
  useEffect(() => { if (!open) input.current?.blur(); }, [open]);
  const term = open ? normalize(query) : '';
  const pitch = pitchQuery(term);
  const searching = term.length > 0;

  const results = useMemo<Result[]>(() => {
    if (!searching) return [];
    const found: Result[] = [];
    const ids = new Set<string>();
    for (const zone of zones?.features ?? []) {
      const p = zone.properties;
      ids.add(p.id);
      if (p.zoneType === 'fence') continue;
      const category = zonePoiCategory(zone);
      const number = p.bookingNumber?.toString() ??
        (p.parentZoneId === 'plan-2026-motorhomes' ? normalize(p.name).match(/[аa]\d+$/)?.[0].replace('а', 'a') : undefined);
      if (pitch) {
        if (number ? !number.startsWith(pitch) : !normalize(p.name).includes(pitch)) continue;
      } else if (!matchesMapSearch(p, category, term)) continue;
      const rank = pitch && number ? (number === pitch ? 0 : 1) : nameRank(p.name, term, p.zoneType === 'stage_area');
      found.push({
        kind: 'zone', id: p.id, name: p.name, item: zone, rank, closed: p.accessRestricted,
        icon: p.zoneType === 'service' ? getPoiIconName(category ?? 'info') : getZoneIconName(p.zoneType),
        distance: origin ? haversineMeters(origin, zoneTargetPoint(zone, zones)) : undefined,
      });
    }
    for (const poi of pois?.features ?? []) {
      const p = poi.properties;
      if (p.sourceZoneId && ids.has(p.sourceZoneId)) continue;
      if (pitch ? !normalize(p.name).includes(pitch) : !matchesMapSearch(p, p.category, term)) continue;
      found.push({
        kind: 'poi', id: p.id, name: p.name, item: poi, closed: p.status === 'closed',
        rank: nameRank(p.name, term, p.category === 'stage'), icon: getPoiIconName(p.category),
        distance: origin ? haversineMeters(origin, poiCoordinate(poi, zones)) : undefined,
      });
    }
    return found.sort((a, b) => Number(!!a.closed) - Number(!!b.closed) ||
      (pitch || !a.rank || !b.rank ? a.rank - b.rank : 0) || (a.distance ?? 0) - (b.distance ?? 0) ||
      a.rank - b.rank || a.name.localeCompare(b.name, 'ru', { numeric: true }));
  }, [searching, pitch, term, pois, zones, origin]);

  const close = () => {
    setQuery('');
    input.current?.blur();
    onClose();
  };
  const select = (result: Result) => {
    close();
    if (result.kind === 'zone') onSelectZone(result.item);
    else onSelectPoi(result.item);
  };

  return (
    <View style={styles.wrap}>
      <View nativeID={Platform.OS === 'web' ? 'map-search-field' : undefined} style={styles.inputWrap}>
        <Ionicons name="search-outline" size={20} color={colors.text} />
        <TextInput
          ref={input}
          accessibilityLabel="Поиск по карте"
          placeholder="Место или номер"
          placeholderTextColor={colors.text}
          value={open ? query : ''}
          onFocus={() => { if (!open) { setQuery(''); onOpen(); } }}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={() => { if (results.length) select(results[0]); }}
          onKeyPress={(event) => { if (event.nativeEvent.key === 'Escape') close(); }}
          style={styles.input}
        />
        {open && (
          <MotionPressable accessibilityRole="button" accessibilityLabel={query ? 'Очистить поиск' : 'Закрыть поиск по карте'}
            onPress={() => { if (query) { setQuery(''); input.current?.focus(); } else close(); }}
            style={styles.clear}>
            <Ionicons name="close" size={20} color={colors.text} />
          </MotionPressable>
        )}
      </View>
      {!searching && children}
      {searching && (
        <ScrollView nativeID="map-search-results" style={styles.results} keyboardShouldPersistTaps="handled"
          accessibilityLabel="Результаты поиска по карте">
          {results.length ? results.map(result => (
            <MotionPressable key={result.kind + result.id} accessibilityRole="button"
              accessibilityLabel={result.name} onPress={() => select(result)} style={styles.result}>
              <Ionicons name={result.closed ? 'lock-closed-outline' : result.icon} size={18} color={colors.primary} />
              <Text numberOfLines={2} style={styles.resultName}>{result.name}</Text>
              {result.distance !== undefined && !result.closed && <Text style={styles.distance}>{formatDistance(result.distance)}</Text>}
            </MotionPressable>
          )) : <Text style={styles.empty}>Ничего не найдено</Text>}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, gap: 10, position: 'relative', zIndex: 120 },
  inputWrap: {
    ...ios.glassControl,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: 15,
  },
  input: {
    flex: 1, minWidth: 0, minHeight: 44, paddingRight: 6,
    ...typography.body, fontSize: 16, color: colors.text, ...webStyle({ outlineWidth: 0 }),
  },
  clear: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  results: {
    ...ios.glassControl, maxHeight: 248, overflow: 'hidden',
  },
  result: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 7 },
  resultName: { flex: 1, ...typography.body, fontSize: 15, lineHeight: 20, color: colors.text },
  distance: { ...typography.caption, color: colors.textSecondary },
  empty: { ...typography.caption, color: colors.text, padding: spacing.lg },
});
