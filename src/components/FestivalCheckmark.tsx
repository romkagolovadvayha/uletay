import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';

// The parent provides the checkbox semantics and the full tap target.
export function FestivalCheckmark({ checked }: { checked: boolean }) {
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
      <Rect
        x={0.75}
        y={0.75}
        width={22.5}
        height={22.5}
        rx={8}
        fill={checked ? colors.primary : 'none'}
        stroke={checked ? colors.primary : 'rgba(255,255,255,.35)'}
        strokeWidth={1.5}
      />
      {checked && (
        <Path
          d="M6.5 12.5 10 16l7.5-8"
          stroke={colors.primaryText}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
    </Svg>
  );
}
