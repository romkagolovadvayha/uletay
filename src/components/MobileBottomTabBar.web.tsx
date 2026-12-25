import React, { useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BottomTabBarHeightCallbackContext } from '@react-navigation/bottom-tabs';
import { CommonActions } from '@react-navigation/native';
import { useMoreMenu } from '../context/MoreMenuContext';
import { TabSpotlight } from './TabSpotlight';
import {
  festivalHomeMark,
  festivalNavigation as geometry,
  mobileTabs as tabs,
  mobileTabIndex,
  festivalNavigationOutline,
  festivalNavigationShadow as shadow,
  festivalNavigationShadowMatrix,
} from '../../shared/navigation-bar';

export const TAB_BAR_INNER_PADDING = 8;
export function MobileBottomTabBar({ state, navigation }: BottomTabBarProps) {
  const nav = useRef<HTMLElement>(null);
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const [size, setSize] = useState({ width: 360, height: 68 });
  const shadowId = `nav-shadow-${useId().replace(/:/g, '')}`;
  useLayoutEffect(() => {
    const element = nav.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setSize((previous) =>
        previous.width === rect.width && previous.height === rect.height
          ? previous
          : { width: rect.width, height: rect.height },
      );
      document.documentElement.style.setProperty('--fest-nav-height', `${rect.height}px`);
      onHeightChange?.(rect.height);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--fest-nav-height');
    };
  }, [onHeightChange]);
  const { visible } = useMoreMenu();
  const sideIndex = mobileTabIndex(state.routes[state.index].name, visible);
  // A 28.4px arc leaves a 6px gap around the 22.4px-radius logo,
  // whose center sits 8px below the menu edge (see .fest-home-mark).
  const outline = festivalNavigationOutline(size.width, size.height);
  const cutout = { clipPath: `path("${outline}")` };
  return (
    <nav ref={nav} className="fest-nav" aria-label="Основная навигация" role="tablist">
      <svg
        className="fest-nav-shadow"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <filter
            id={shadowId}
            filterUnits="userSpaceOnUse"
            x="-40"
            y="-65"
            width={size.width + 80}
            height={size.height + 120}
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceAlpha" stdDeviation={shadow.blur} result="blur" />
            <feOffset in="blur" dy={shadow.offsetY} result="offset" />
            <feComposite in="offset" in2="SourceAlpha" operator="out" />
            <feColorMatrix type="matrix" values={festivalNavigationShadowMatrix} />
          </filter>
        </defs>
        <path d={outline} fill="black" filter={`url(#${shadowId})`} />
      </svg>
      <div className="fest-nav-surface" style={cutout} aria-hidden="true" />
      <svg
        className="fest-nav-edge"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d={outline} fill="none" />
      </svg>
      <div className="fest-nav-beam-clip" style={cutout} aria-hidden="true">
        <div className="fest-nav-beam-track" data-visible={tabs[sideIndex].name !== 'HomeTab'}>
          <TabSpotlight
            activeIndex={sideIndex}
            tabCount={tabs.length}
            width={Math.max(0, size.width - 20)}
            height={54}
          />
        </div>
      </div>
      {tabs.map((tab, index) => {
        const route = state.routes.find((item) => item.name === tab.name);
        if (!route) return null;
        const focused = sideIndex === index;
        return (
          <button
            key={tab.name}
            type="button"
            role="tab"
            aria-selected={focused}
            aria-label={tab.label}
            aria-haspopup={tab.name === 'MoreTab' ? 'dialog' : undefined}
            style={{ width: tab.width + '%' }}
            className={`fest-nav-item${tab.name === 'HomeTab' ? ' fest-nav-home' : ''}`}
            onClick={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!event.defaultPrevented)
                navigation.dispatch({ ...CommonActions.navigate(route.name), target: state.key });
            }}
          >
            {tab.name === 'HomeTab' ? (
              <span className="fest-home-mark">
                <svg
                  aria-hidden="true"
                  width={geometry.markWidth}
                  height={geometry.markHeight}
                  viewBox={festivalHomeMark.viewBox}
                >
                  <path d={festivalHomeMark.path} fill={festivalHomeMark.fill} />
                </svg>
              </span>
            ) : (
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={focused ? 2.2 : 1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={tab.icon} />
              </svg>
            )}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
