import { StyleSheet } from 'react-native';
import { festivalNative as f } from './native-festival';
import { colors } from './colors';
import { appFont } from './typography';
export const packingStyles = StyleSheet.create({
  screen: { ...f.screen }, outer: { width: '100%', maxWidth: 940, alignSelf: 'center', paddingHorizontal: 16 },
  trip: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, marginBottom: 6 },
  tripTabs: { flexShrink: 0 },
  byCar: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 7, marginLeft: 'auto' },
  carLabel: { ...f.body, ...appFont('semiBold'), fontSize: 13 },
  undo: { position: 'absolute', alignSelf: 'center', width: '94%', maxWidth: 560, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 16, borderRadius: 20, backgroundColor: '#49333f' },
  undoTitle: { ...f.body, flex: 1 },
  miniProgress: { width: 64, alignItems: 'flex-end', gap: 2, paddingVertical: 4 }, miniLabel: { ...f.muted, fontSize: 10, lineHeight: 13 },
  count: { ...appFont('bold'), fontSize: 17, lineHeight: 21, color: colors.primary }, track: { width: '100%', height: 2, borderRadius: 2, backgroundColor: 'rgba(255,255,255,.1)', overflow: 'hidden' }, fill: { height: 2, borderRadius: 2, backgroundColor: colors.primary },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }, filterTabs: { flex: 1, minWidth: 0 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' },
  group: { ...f.glass, overflow: 'hidden', borderRadius: 20 }, groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 60 },
  groupTitle: { ...appFont('semiBold'), color: colors.text, fontSize: 15, lineHeight: 21, flex: 1 }, groupCount: { ...f.muted, fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, gap: 12 }, rowLabel: { ...f.body, fontSize: 14, flex: 1, minWidth: 0 }, doneLabel: { color: '#ad9ba7', textDecorationLine: 'line-through' },
  rowWrap: { flexDirection: 'row', alignItems: 'center' }, rowFlex: { flex: 1 }, remove: { width: 44, minHeight: 54, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  sectionBody: { paddingBottom: 8 }, add: { marginTop: 18 }, input: { ...appFont('regular'), color: colors.text, backgroundColor: 'rgba(255,255,255,.06)', fontSize: 16, lineHeight: 24, minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,.17)', paddingHorizontal: 14, paddingVertical: 12 },
  inputLabel: { ...f.body, marginBottom: 8 }, form: { gap: 14 }, error: { ...f.muted, color: '#ffc1cf', marginVertical: 8 }, empty: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 42, width: '100%' },
});
