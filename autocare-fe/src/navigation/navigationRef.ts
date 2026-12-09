import { createNavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList, TabRoute } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/**
 * Switching main destination resets the stack to that one screen, the way a tab bar
 * behaves, instead of piling Home → Vehicles → Home onto the history.
 */
export function goToTab(tab: TabRoute) {
  if (!navigationRef.isReady()) return;
  const current = navigationRef.getCurrentRoute()?.name;
  if (current === tab) return;
  navigationRef.reset({ index: 0, routes: [{ name: tab }] });
}
