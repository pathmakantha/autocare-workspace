import React, { createContext, useContext } from 'react';
import type { RootStackParamList } from '@/navigation/types';

export type RouteName = keyof RootStackParamList | undefined;

/** The focused route, published by the NavigationContainer for chrome outside the stack. */
export const CurrentRouteContext = createContext<RouteName>(undefined);
export const useCurrentRoute = () => useContext(CurrentRouteContext);

export function CurrentRouteProvider({ value, children }: { value: RouteName; children: React.ReactNode }) {
  return <CurrentRouteContext.Provider value={value}>{children}</CurrentRouteContext.Provider>;
}
