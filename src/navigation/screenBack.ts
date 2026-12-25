import { StackActions, type TabNavigationState } from '@react-navigation/native';
import { navigationRef } from './navigationRef';
import type { RootTabParamList } from './types';

// A detail opened via a shared URL may be the only screen in its stack.
// Replace it with its list in that case so Back can't reopen the same detail.
export function goBackFromScreen() {
  if (!navigationRef.isReady()) return;
  const root = navigationRef.getRootState();
  if (!root) return;
  const tab = root.routes[root.index];
  const stack = tab.state;
  const index = stack?.index ?? 0;
  const current = stack?.routes[index]?.name;
  const previous = stack?.routes[index - 1]?.name;

  // A card opened on Home is the only route in its stack. Direct URLs also
  // produce single-route stacks, but have no preceding Home entry.
  if (
    stack?.routes.length === 1 && (
      (tab.name === 'ScheduleTab' && (current === 'LiveDetail' || current === 'AutographDetail')) ||
      (tab.name === 'HeadlinersTab' && current === 'HeadlinerDetail')
    )
  ) {
    const history = root.history as TabNavigationState<RootTabParamList>['history'] | undefined;
    const from = history?.at(-2);
    if (
      from?.type === 'route' && history?.at(-1)?.key === tab.key &&
      root.routes.some((route) => route.key === from.key && route.name === 'HomeTab') &&
      navigationRef.canGoBack()
    ) {
      return navigationRef.goBack();
    }
  }

  if (stack?.key && (!previous || previous === 'MoreHome')) {
    const replace = (name: string, params?: object) =>
      navigationRef.dispatch({ ...StackActions.replace(name, params), target: stack.key });
    switch (current) {
      case 'HeadlinerDetail':
        return replace('HeadlinersMain');
      case 'FoodCourtDetail':
        return replace('FoodCourtMain');
      case 'AutographDetail':
        return tab.name === 'Autographs'
          ? replace('AutographsMain')
          : replace('ScheduleMain', { view: 'autographs' });
      case 'FullSchedule':
      case 'LiveDetail':
        return replace('ScheduleMain');
    }
  }
  if (navigationRef.canGoBack()) navigationRef.goBack();
  else navigationRef.navigate('HomeTab');
}
