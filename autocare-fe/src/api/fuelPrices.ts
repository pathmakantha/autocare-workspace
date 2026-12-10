import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Sri Lankan pump prices from the Ceylon Petroleum Corporation's own price feed (the one
 * behind ceypetco.gov.lk/marketing-sales). The feed does not allow other websites to read
 * it from a browser, so on the web the app reads it through its own address: the Vercel
 * config (scripts/web-vercel.json) forwards /cpc/fuel-prices to it. Apps read it directly.
 */
const FEED = 'https://api.ceypetco.gov.lk/api/admin/fuel-prices/active?limit=100';
const URL = Platform.OS === 'web' ? '/cpc/fuel-prices' : FEED;
const CACHE_KEY = 'autocare:fuelPrices';

export interface FuelPrice {
  name: string;
  pricePerLitre: number;
  /** YYYY-MM-DD the price took effect. */
  since: string;
}
export interface FuelPriceList {
  prices: FuelPrice[];
  /** When this device last read the feed (ISO). */
  fetchedAt: string;
}

// The road fuels, in the order people look for them. Kerosene and furnace oil are left out.
const WANTED: [match: string, name: string][] = [
  ['Lanka Petrol 92 Octane', 'Petrol 92 Octane'],
  ['Lanka Petrol 95 Octane', 'Petrol 95 Octane'],
  ['Lanka Auto Diesel', 'Auto Diesel'],
  ['Lanka Super Diesel', 'Super Diesel'],
];

function parse(body: unknown): FuelPrice[] {
  const rows = (body as { data?: { product?: string; price?: number; effectiveDate?: string; status?: string }[] })?.data;
  if (!Array.isArray(rows)) return [];
  const out: FuelPrice[] = [];
  for (const [match, name] of WANTED) {
    const r = rows.find((x) => x.status !== 'inactive' && typeof x.product === 'string' && x.product.startsWith(match));
    if (r && typeof r.price === 'number' && r.price > 0) out.push({ name, pricePerLitre: r.price, since: String(r.effectiveDate ?? '').slice(0, 10) });
  }
  return out;
}

export async function loadCachedFuelPrices(): Promise<FuelPriceList | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as FuelPriceList) : null;
  } catch {
    return null;
  }
}

/** Reads the feed; saves and returns the prices, or null when it cannot be reached. */
export async function fetchFuelPrices(): Promise<FuelPriceList | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(URL, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const prices = parse(await res.json());
    if (!prices.length) return null;
    const list = { prices, fetchedAt: new Date().toISOString() };
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(list)).catch(() => {});
    return list;
  } catch {
    return null;
  }
}
