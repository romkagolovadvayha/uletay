import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { openExternalUrl } from '../../utils/openExternalUrl';

const credits = [
  ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
  ['Three.js', 'https://threejs.org/'],
] as const;

export function MapCredits() {
  return <View style={styles.wrap}>
    <Text style={styles.info}>Mapzen Terrain Tiles</Text>
    {credits.map(([label, href]) => <Text key={href} accessibilityRole="link"
      onPress={() => openExternalUrl(href)} style={styles.link}>{label}</Text>)}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  info: { ...typography.caption, lineHeight: 36, color: colors.textSecondary },
  link: { ...typography.caption, lineHeight: 36, color: colors.textSecondary, textDecorationLine: 'underline' },
});
