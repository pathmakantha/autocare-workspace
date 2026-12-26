import en, { type Dict } from './en';
import si from './si';
import ta from './ta';

export const LOCALES = ['en', 'si', 'ta'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', si: 'සිංහල', ta: 'தமிழ்' };

const DICTS: Record<Locale, Dict> = { en, si, ta };

export const hasLocale = (l: string): l is Locale => (LOCALES as readonly string[]).includes(l);
export const getDictionary = (l: Locale): Dict => DICTS[l];
export type { Dict };

export { fmt } from './fmt';
