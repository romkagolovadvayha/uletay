import { webStyle, webLabel } from '../theme/ios';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { getFoodCourtPriceLabel } from '../utils/foodCourtHelpers';
import { FoodCourtVendor, type FoodCourtMenuItem } from '../types';
import { getRemoteImageSource, getRemoteListImageSource } from '../utils/imageSource';
import { colors } from '../theme/colors';
import { radius } from '../theme/radius';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { festivalNative as f } from '../theme/native-festival';
import { MotionPressable } from './MotionPressable';
import { FoodRatingBadge, useFoodRating } from './FoodRatingBadge';

type Props = {
  vendor: FoodCourtVendor;
  onPress?: () => void;
  large?: boolean;
  dish?: FoodCourtMenuItem;
};

function getCategoryIcon(category: FoodCourtVendor['category']): keyof typeof Ionicons.glyphMap {
  switch (category) {
    case 'drinks':
      return 'cafe';
    case 'desserts':
      return 'ice-cream';
    default:
      return 'restaurant';
  }
}

function FoodCourtThumbnail({ vendor, large }: { vendor: FoodCourtVendor; large?: boolean }) {
  const size = large ? 220 : 72;
  const [useFull, setUseFull] = useState(large);
  const listSource = !large ? getRemoteListImageSource(vendor.imageUrl) : undefined;
  const source = vendor.imageUrl
    ? useFull || !listSource
      ? getRemoteImageSource(vendor.imageUrl)
      : listSource
    : undefined;

  if (source) {
    return (
      <Image
        source={source}
        style={[styles.thumb, { width: size, height: size, borderRadius: large ? radius.xl : radius.md }]}
        contentFit="cover"
        allowDownscaling
        cachePolicy="disk"
        decodeFormat={large ? 'argb' : 'rgb'}
        recyclingKey={`${vendor.id}:${useFull ? 'full' : 'list'}`}
        accessibilityLabel={vendor.name}
        alt={vendor.name}
        priority={large ? 'high' : 'low'}
        loading={Platform.OS === 'web' ? (large ? 'eager' : 'lazy') : undefined}
        onError={() => {
          if (!useFull) {
            setUseFull(true);
          }
        }}
      />
    );
  }

  return (
    <LinearGradient
      colors={[vendor.imageTint, colors.fallbackGradientEnd]}
      style={[styles.thumb, { width: size, height: size, borderRadius: large ? radius.xl : radius.md }]}
    >
      <Ionicons name={getCategoryIcon(vendor.category)} size={large ? 48 : 28} color={colors.primary} />
    </LinearGradient>
  );
}

export function FoodCourtCard({ vendor, onPress, large, dish }: Props) {
  const rating = useFoodRating(vendor.id);
  if (large) {
    return (
      <View style={styles.heroWrap}>
        <FoodCourtThumbnail vendor={vendor} large />
      </View>
    );
  }

  return (
    <MotionPressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.card}
    >
      <FoodCourtThumbnail vendor={vendor} />
      <View style={styles.content}>
        <Text style={[styles.name, rating && styles.nameWithRating]} numberOfLines={1}>
          {webLabel(vendor.name)}
        </Text>
        <Text style={styles.description} numberOfLines={2}>
          {dish?.name || vendor.description}
        </Text>
        {dish?.price || getFoodCourtPriceLabel(vendor) ? <Text style={[f.body,{fontSize:12,lineHeight:17,color:colors.primary}]}>{dish?.price || getFoodCourtPriceLabel(vendor)}</Text> : null}
      </View>
      <FoodRatingBadge rating={rating} />
    </MotionPressable>
  );
}

export { FoodCourtThumbnail };

const styles = StyleSheet.create({
  card: {
    ...f.glass,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: radius.lg,
  },
  thumb: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceCard,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  name: {
    ...typography.artistName,
    color: colors.text,
    fontSize: 14,
    ...webStyle({ fontSize: 17, lineHeight: 22 }),
  },
  description: {
    ...f.muted,
    ...webStyle({ fontSize: 14, lineHeight: 20 }),
  },
  nameWithRating: { paddingRight: 64 },
  heroWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
});
