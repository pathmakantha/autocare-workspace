import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { BUILT_IN_QUOTAS, fetchQuotas, loadCachedQuotas, type FuelQuotaTable } from '@/api/fuelQuotas';

/** The current Fuel Pass quota table: saved copy at once, then the site's, refreshed on return. */
export function useFuelQuotas(enabled: boolean): FuelQuotaTable {
  const [table, setTable] = useState<FuelQuotaTable>(BUILT_IN_QUOTAS);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadCachedQuotas().then((t) => alive && t && setTable(t));
    const refresh = () => fetchQuotas().then((t) => alive && t && setTable(t));
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      alive = false;
      sub.remove();
    };
  }, [enabled]);
  return table;
}
