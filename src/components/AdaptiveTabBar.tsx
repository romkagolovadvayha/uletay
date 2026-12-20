import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { useIsTablet } from '../hooks/useIsTablet';
import { MobileBottomTabBar } from './MobileBottomTabBar';
import { TabletSidebar } from './TabletSidebar';
import { isChatTab } from '../navigation/ChatReturn';

export function AdaptiveTabBar(props: BottomTabBarProps) {
  const isTablet = useIsTablet();

  if (isTablet) {
    return <TabletSidebar {...props} />;
  }

  return isChatTab(props.state.routes[props.state.index]) ? null : <MobileBottomTabBar {...props} />;
}
