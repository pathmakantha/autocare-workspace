import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchFuelPrices, loadCachedFuelPrices, type FuelPrice } from '@/api/fuelPrices';

export type FuelPriceSource = 'live' | 'saved' | 'none';

/**
 * Current CEYPETCO pump prices for Sri Lanka. Shows the prices saved on this device at
 * once, then reads the feed, again whenever the app comes back to the front and every
 * 30 minutes while it stays open (prices change at midnight on revision days).
 */
export function useFuelPrices(enabled: boolean): { prices: FuelPrice[]; source: FuelPriceSource } {
  const [prices, setPrices] = useState<FuelPrice[]>([]);
  const [source, setSource] = useState<FuelPriceSource>('none');

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadCachedFuelPrices().then((c) => {
      if (alive && c?.prices.length) {
        setPrices((p) => (p.length ? p : c.prices));
        setSource((s) => (s === 'live' ? s : 'saved'));
      }
    });
    const refresh = () =>
      fetchFuelPrices().then((l) => {
        if (alive && l) {
          setPrices(l.prices);
          setSource('live');
        }
      });
    refresh();
    const timer = setInterval(refresh, 30 * 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled]);

  return { prices, source };
}
