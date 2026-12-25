import { ios, webStyle } from '../theme/ios';
import { Image } from 'expo-image';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { ExternalLink } from './ExternalLink';
import { festivalNative as f } from '../theme/native-festival';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import {
  buildYandexMusicArtistSearchUrl,
  buildYandexMusicSearchUrl,
} from '../utils/yandexMusic';

const YANDEX_MUSIC_LOGO = require('../../assets/images/yandex-music-logo.webp');

type Props = {
  artist: string;
  track?: string;
  variant?: 'icon' | 'listen';
  size?: number;
  inHeader?: boolean;
};

export function YandexMusicLink({ artist, track, variant = 'icon', size = 32, inHeader = false }: Props) {
  const url = useMemo(
    () =>
      track
        ? buildYandexMusicSearchUrl(artist, track)
        : buildYandexMusicArtistSearchUrl(artist),
    [artist, track],
  );

  const accessibilityLabel = track
    ? `Открыть «${track}» в Яндекс Музыке`
    : `Слушать ${artist} в Яндекс Музыке`;

  if (variant === 'listen') {
    return (
      <ExternalLink
        href={url}
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.listenTarget, pressed && styles.pressed]}
      >
        <View style={styles.listenButton}>
          <View style={styles.listenRow}>
            <Text style={styles.listenLabel} numberOfLines={1}>
              Слушать в
            </Text>
            <Image
              source={YANDEX_MUSIC_LOGO}
              style={styles.listenLogo}
              contentFit="contain"
              accessibilityLabel=""
              alt=""
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.listenBrand} numberOfLines={1}>
              Яндекс Музыка
            </Text>
          </View>
        </View>
      </ExternalLink>
    );
  }

  const targetSize = inHeader ? f.headerIcon.width : Math.max(44, size);
  const targetMargin = inHeader ? 0 : (size - targetSize) / 2;

  return (
    <ExternalLink
      href={url}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconTarget,
        {
          width: targetSize,
          height: targetSize,
          marginHorizontal: targetMargin,
          marginVertical: targetMargin,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={inHeader ? f.headerIcon : [styles.iconButton, { width: targetSize, height: targetSize, borderRadius: targetSize / 2 }]}>
        <Image
          source={YANDEX_MUSIC_LOGO}
          style={{ width: Math.min(24, size), height: Math.min(24, size), borderRadius: 12 }}
          contentFit="contain"
          accessibilityLabel=""
          alt=""
          accessibilityIgnoresInvertColors
        />
      </View>
    </ExternalLink>
  );
}

const styles = StyleSheet.create({
  iconTarget: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    ...webStyle({ minHeight: 44, minWidth: 44 }),
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(10,5,9,.3)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,.13)',
  },
  listenTarget: {
    alignSelf: 'center',
    minHeight: 44,
    marginTop: -3,
    marginBottom: spacing.lg - 3,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
  },
  listenButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'transparent',
    maxWidth: '100%',
    ...(Platform.OS === 'web' ? { whiteSpace: 'nowrap' as never } : null),
    ...ios.chip, ...webStyle({ justifyContent: 'center' }),
  },
  listenRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  listenLabel: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
    textTransform: 'none',
    letterSpacing: 0,
    flexShrink: 0,
    ...ios.secondary,
  },
  listenLogo: {
    width: 22,
    height: 22,
    flexShrink: 0,
  },
  listenBrand: {
    ...typography.body,
    color: colors.text,
    fontSize: 13,
    textTransform: 'none',
    letterSpacing: 0,
    flexShrink: 0,
    ...ios.secondary,
  },
  pressed: {
    opacity: 0.72,
  },
});
