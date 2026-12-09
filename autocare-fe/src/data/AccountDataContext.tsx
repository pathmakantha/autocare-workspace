import React, { createContext, useContext } from 'react';
import { useAccountData } from './useAccountData';

const RefreshContext = createContext<() => Promise<void>>(async () => {});

/** Lets any screen retry or pull-to-refresh the account data. */
export const useRefreshAccount = () => useContext(RefreshContext);

export function AccountDataProvider({ children }: { children: React.ReactNode }) {
  const refresh = useAccountData();
  return <RefreshContext.Provider value={refresh}>{children}</RefreshContext.Provider>;
}
