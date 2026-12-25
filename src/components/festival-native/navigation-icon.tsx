import React from 'react';
import Svg, { Path } from 'react-native-svg';

export function NativeNavigationIcon({ path, selected }: { path: string; selected: boolean }) {
  return (
    <Svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke={selected ? '#ffda00' : '#d2c9d1'}
      strokeWidth={selected ? 2.2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={path} />
    </Svg>
  );
}
