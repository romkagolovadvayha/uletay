import React from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeSheet } from '../NativeSheet';

type Props = {
  visible: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onHeightChange?: (height: number) => void;
};

export function MapPoiPopup({ visible, ...props }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Picking a point and minimizing the route intentionally hide the sheet.
  // A subsequent native dismissal must not reset the new map state.
  return <NativeSheet open={visible} {...props} maxHeight={Math.max(150, height - insets.top - 182)}
    onClose={() => { if (visible) props.onClose(); }} />;
}
