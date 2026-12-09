import type { UiStrings } from '@/i18n/ui';
import { fmt } from '@/i18n/ui';

/** Thousands grouping without relying on Intl (Hermes on older Android lacks full ICU). */
export function groupDigits(n: number, decimals = 0): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, dec] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${n < 0 ? '-' : ''}${grouped}${dec ? '.' + dec : ''}`;
}

/** "LKR 12,500" — currency code first, as on Sri Lankan receipts and bank statements. */
export function formatMoney(amount: number, currency: string = 'LKR', decimals = 0): string {
  return `${currency} ${groupDigits(amount, decimals)}`;
}

/** "LKR 28.5k" for chart centres and tight spaces. */
export function formatMoneyCompact(amount: number, currency: string = 'LKR'): string {
  if (amount >= 1_000_000) return `${currency} ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (amount >= 1000) return `${currency} ${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return formatMoney(amount, currency);
}

export function formatKm(km: number, t: UiStrings): string {
  return `${groupDigits(Math.round(km))} ${t.km}`;
}

/** Parses YYYY-MM-DD as a local calendar date (not UTC midnight, which shifts a day in UTC+5:30). */
export function parseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function todayIso() {
  return toIsoDate(new Date());
}

export function monthNames(t: UiStrings, long = false) {
  return (long ? t.monthsLong : t.monthsShort).split(',');
}

/** "24 Dec 2026" in the active language's month names. */
export function formatDate(iso: string | null | undefined, t: UiStrings, opts: { year?: boolean } = {}): string {
  const d = parseDate(iso);
  if (!d) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = monthNames(t)[d.getMonth()];
  return opts.year === false ? `${day} ${mon}` : `${day} ${mon} ${d.getFullYear()}`;
}

export function formatMonthYear(year: number, month: number, t: UiStrings) {
  return `${monthNames(t, true)[month]} ${year}`;
}

/** Whole calendar days from today to the date (negative = past). */
export function daysUntil(iso: string | null | undefined): number | null {
  const d = parseDate(iso);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

export function daysLabel(days: number, t: UiStrings): string {
  if (days === 0) return t.dueToday;
  if (days < 0) return fmt(t.daysAgo, { n: Math.abs(days) });
  return days === 1 ? t.dayLeft : fmt(t.daysLeft, { n: days });
}

export function greeting(t: UiStrings, now = new Date()) {
  const h = now.getHours();
  return h < 12 ? t.goodMorning : h < 17 ? t.goodAfternoon : t.goodEvening;
}

export function firstName(name?: string | null) {
  return (name || '').trim().split(/\s+/)[0] || '';
}

export function initials(name?: string | null) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
