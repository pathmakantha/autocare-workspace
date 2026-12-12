import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SITE_URL } from '@/utils/links';
import type { Vehicle } from '@/types/vehicle';

/**
 * National Fuel Pass weekly quotas by vehicle class. There is no official feed to read
 * them from, so they are kept in one file on our own site
 * (autocare-landing/public/data/fuel-quotas.json). When the Ministry or CPC announces new
 * quotas, edit that file and redeploy the site: every app picks it up on its next load,
 * with no app update. BUILT_IN is only used until that file has been read once.
 */
export type QuotaClass = 'MOTORCYCLE' | 'THREE_WHEELER' | 'CAR' | 'VAN' | 'BUS' | 'LORRY';
export interface FuelQuotaTable {
  /** YYYY-MM-DD the quotas took effect. */
  asOf: string;
  /** Day the week resets, 0 = Sunday. */
  weekStartsOn: number;
  source: string;
  litresPerWeek: Record<QuotaClass, number>;
}

export const BUILT_IN_QUOTAS: FuelQuotaTable = {
  asOf: '2026-03-21',
  weekStartsOn: 0,
  source: 'Ceylon Petroleum Corporation, revised QR quotas from 21 March 2026',
  litresPerWeek: { MOTORCYCLE: 8, THREE_WHEELER: 20, CAR: 25, VAN: 50, BUS: 100, LORRY: 200 },
};

const URL = Platform.OS === 'web' ? '/data/fuel-quotas.json' : `${SITE_URL}/data/fuel-quotas.json`;
const CACHE_KEY = 'autocare:fuelQuotas';
const CLASSES = Object.keys(BUILT_IN_QUOTAS.litresPerWeek) as QuotaClass[];

function valid(x: unknown): x is FuelQuotaTable {
  const t = x as FuelQuotaTable;
  return (
    !!t &&
    typeof t.asOf === 'string' &&
    typeof t.weekStartsOn === 'number' &&
    !!t.litresPerWeek &&
    CLASSES.every((c) => typeof t.litresPerWeek[c] === 'number' && t.litresPerWeek[c] >= 0)
  );
}

export async function loadCachedQuotas(): Promise<FuelQuotaTable | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    const t = raw ? JSON.parse(raw) : null;
    return valid(t) ? t : null;
  } catch {
    return null;
  }
}

export async function fetchQuotas(): Promise<FuelQuotaTable | null> {
  try {
    const res = await fetch(URL, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!res.ok) return null;
    const t = await res.json();
    if (!valid(t)) return null;
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(t)).catch(() => {});
    return t;
  } catch {
    return null;
  }
}

/** Which Fuel Pass class a vehicle falls in. Older free-text types are matched by keyword. */
export function quotaClass(v: Pick<Vehicle, 'vehicleType'>): QuotaClass {
  const raw = (v.vehicleType || '').toUpperCase();
  if (/BIKE|MOTOR ?CYCLE|SCOOT|MOTO/.test(raw)) return 'MOTORCYCLE';
  if (/TUK|THREE|3 ?WHEEL|TRICYCLE|AUTO ?RICKSHAW/.test(raw)) return 'THREE_WHEELER';
  if (/BUS|COACH/.test(raw)) return 'BUS';
  if (/LORRY|TRUCK/.test(raw)) return 'LORRY';
  if (/VAN|DUAL|CAB$/.test(raw)) return 'VAN';
  return 'CAR';
}

/** Start of the current quota week (local time). */
export function quotaWeekStart(weekStartsOn: number, now = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - weekStartsOn + 7) % 7));
  return d;
}
