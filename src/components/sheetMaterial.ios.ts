import { Platform } from 'react-native';
import {
  preferredColorScheme,
  presentationBackground,
  presentationCornerRadius,
} from '@expo/ui/swift-ui/modifiers';

// SwiftUI paints the entire presentation, including the home-indicator inset.
export const sheetMaterial = {
  modifiers: [
    preferredColorScheme('dark'),
    // On iOS 26 a custom presentation material flattens the system glass.
    ...(Number.parseFloat(String(Platform.Version)) >= 26
      ? []
      : [presentationBackground({ type: 'material', material: 'regular' })]),
    presentationCornerRadius(28),
  ],
};

export function SheetBackground() {
  return null;
}
