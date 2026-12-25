import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { MotionPressable } from '../MotionPressable';

type MapErrorBoundaryProps = {
  children: React.ReactNode;
  onError: (message?: string) => void;
};

type MapErrorBoundaryState = {
  hasError: boolean;
};

class MapErrorBoundary extends React.Component<MapErrorBoundaryProps, MapErrorBoundaryState> {
  state: MapErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error?.message);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function useMapLoading(active: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState<{ message?: string } | null>(null);

  const fail = useCallback((message?: string) => setFailure({ message }), []);
  const ready = useCallback(() => {
    setLoaded(true);
    setFailure(null);
  }, []);
  const retry = useCallback(() => {
    setLoaded(false);
    setFailure(null);
    setAttempt(value => value + 1);
  }, []);

  useEffect(() => {
    if (!active || loaded || failure) return;
    // Pause the watchdog in the background. A late first frame can still recover.
    const timer = setTimeout(fail, 30_000);
    return () => clearTimeout(timer);
  }, [active, loaded, failure, attempt, fail]);

  return { attempt, loaded, failure, fail, ready, retry };
}

type Props = { children: React.ReactNode; load: ReturnType<typeof useMapLoading> };

export function MapLoadBoundary({ children, load }: Props) {
  return (
    <View style={styles.mapLayer}>
      <MapErrorBoundary key={load.attempt} onError={load.fail}>
        {children}
      </MapErrorBoundary>
      {!load.loaded && !load.failure ? (
        <View style={styles.mapLoading} pointerEvents="none">
          <ActivityIndicator
            size="large"
            color={colors.primary}
            accessibilityLabel="Загружаем карту"
          />
          <Text style={styles.mapLoadingText}>Загружаем карту…</Text>
        </View>
      ) : null}
      {load.failure ? (
        <View style={styles.mapError}>
          <Text style={styles.mapErrorTitle}>Карта недоступна</Text>
          <Text style={styles.mapErrorText}>
            {load.failure.message ??
              'Для 3D-карты нужен WebGL. Повторите загрузку или откройте карту в другом браузере.'}
          </Text>
          <MotionPressable accessibilityRole="button" accessibilityLabel="Повторить загрузку карты"
            style={styles.mapInfoCategory} onPress={load.retry}>
            <Text style={styles.mapInfoLabel}>Повторить загрузку</Text>
          </MotionPressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  mapLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
  },
  mapInfoLabel: { ...typography.caption, color:colors.text },
  mapInfoCategory: { minHeight:44, paddingHorizontal:spacing.md, justifyContent:'center', borderRadius:16, backgroundColor:colors.surfaceMuted },
  mapLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  mapLoadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  mapError: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  mapErrorTitle: {
    ...typography.screenTitle,
    color: colors.text,
    textAlign: 'center',
  },
  mapErrorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
