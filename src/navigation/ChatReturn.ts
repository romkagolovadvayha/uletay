import { CommonActions, type NavigationState } from '@react-navigation/native';
import { navigationRef } from './navigationRef';

type Target = { name: string; params?: object };
type Tab = Target & { state?: { index?: number; routes: readonly Target[] } };

export function isChatTab(tab: Tab) {
  if (tab.name === 'ChatTab') return true;
  if (tab.name !== 'MoreTab') return false;
  const nested = tab.state?.routes[tab.state.index ?? 0];
  return (nested?.name ?? (tab.params as {screen?: string})?.screen) === 'Chat';
}

// Only chat is a full-screen detour. Preserve the existing tab history
// so the header, browser and Android Back all return to the same screen.
export function openChatAction(state: NavigationState) {
  const index = state.routes.findIndex(tab => tab.name === 'ChatTab');
  if (index < 0 || index === state.index) return null;
  const entry = { type: 'route', key: state.routes[index].key };
  return CommonActions.reset({ ...state, index, history: [...(state.history ?? []), entry] });
}

export function goBackFromChat() {
  if (!navigationRef.isReady()) return;
  // Ignore a late end event if Android already handled the system back gesture.
  const route: string | undefined = navigationRef.getCurrentRoute()?.name;
  if (route !== 'ChatTab' && route !== 'Chat') return;
  if (navigationRef.canGoBack()) navigationRef.goBack();
  else navigationRef.navigate('HomeTab');
}
