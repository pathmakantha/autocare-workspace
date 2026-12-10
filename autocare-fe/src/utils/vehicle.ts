import type { Vehicle } from '@/types/vehicle';
import type { UiStrings } from '@/i18n/ui';

export type VehicleCategory = 'CAR' | 'MOTORCYCLE' | 'THREE_WHEELER' | 'VAN';
export const VEHICLE_CATEGORIES: VehicleCategory[] = ['CAR', 'MOTORCYCLE', 'THREE_WHEELER', 'VAN'];

export type FuelType = 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'OTHER';
export const FUEL_TYPES: FuelType[] = ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'OTHER'];

/**
 * vehicleType used to be free text ("Sedan", "Bike", "Tuk"), so older rows are mapped
 * onto a category by keyword. New rows store the category code itself.
 */
export function vehicleCategory(v: Pick<Vehicle, 'vehicleType'>): VehicleCategory {
  const raw = (v.vehicleType || '').toUpperCase();
  if ((VEHICLE_CATEGORIES as string[]).includes(raw)) return raw as VehicleCategory;
  if (/BIKE|MOTOR ?CYCLE|SCOOT|MOTO/.test(raw)) return 'MOTORCYCLE';
  if (/TUK|THREE|3 ?WHEEL|AUTO ?RICKSHAW/.test(raw)) return 'THREE_WHEELER';
  if (/VAN|BUS|LORRY|TRUCK|CAB$/.test(raw)) return 'VAN';
  return 'CAR';
}

export function categoryLabel(cat: VehicleCategory, t: UiStrings) {
  return { CAR: t.catCar, MOTORCYCLE: t.catMotorcycle, THREE_WHEELER: t.catThreeWheeler, VAN: t.catVan }[cat];
}

export function fuelLabel(f: string | null | undefined, t: UiStrings) {
  switch (f) {
    case 'PETROL':
      return t.fuelPetrol;
    case 'DIESEL':
      return t.fuelDiesel;
    case 'HYBRID':
      return t.fuelHybrid;
    case 'ELECTRIC':
      return t.fuelElectric;
    case 'OTHER':
      return t.fuelOther;
    default:
      return null;
  }
}

/** "Toyota Aqua" — the nickname wins, then make + model, then the plate. */
export function vehicleDisplayName(v: Vehicle) {
  return v.name?.trim() || [v.brand, v.model].filter(Boolean).join(' ') || v.registrationNumber;
}

/* ------------------------------------------------------------------ */
/* Sri Lankan registration numbers                                     */
/* ------------------------------------------------------------------ */

const PROVINCES = ['WP', 'CP', 'SP', 'NP', 'EP', 'NW', 'NC', 'UP', 'SG'];

/**
 * Normalises the formats in use on Sri Lankan plates:
 *  - current letter series, optional province prefix: "CAB-1234", "WP CAB-1234", "KA-1234"
 *  - older numeric series: "65-1234", "250-1234"
 *  - the vintage "ශ්‍රී" series: "19 ශ්‍රී 1234"
 * Returns null when the input does not match any of them.
 */
export function normaliseRegistration(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!s) return null;

  const sri = /^(\d{1,2})\s?(ශ්‍රී|ශ්රී|SRI)\s?(\d{4})$/.exec(s);
  if (sri) return `${sri[1]} ශ්‍රී ${sri[3]}`;

  const letters = /^(?:([A-Z]{2})\s?)?([A-Z]{2,3})\s?-?\s?(\d{4})$/.exec(s);
  if (letters) {
    const [, prov, series, num] = letters;
    if (prov && !PROVINCES.includes(prov)) return null;
    return `${prov ? prov + ' ' : ''}${series}-${num}`;
  }

  const numeric = /^(\d{1,3})\s?-?\s?(\d{4})$/.exec(s);
  if (numeric) return `${numeric[1]}-${numeric[2]}`;

  return null;
}

export function isValidRegistration(input: string) {
  return normaliseRegistration(input) !== null;
}

/** Strips the province prefix for compact display on plates ("WP CAB-1234" → "CAB-1234"). */
export function plateDisplay(reg: string) {
  const parts = reg.trim().split(' ');
  return parts.length === 2 && PROVINCES.includes(parts[0]) ? parts[1] : reg;
}
