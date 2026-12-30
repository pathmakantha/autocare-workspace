import type { ServiceCategory } from '../domain/services';
export type ScanKind = 'meter' | 'service' | 'licence' | 'driver' | 'receipt';
export type Line = { text: string; confidence: number; x: number; y: number; width: number; height: number };
export type ScanOutput = { lines?: Line[]; error?: boolean };

const unique = <T>(items: T[]) => [...new Set(items)];
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const labels: Partial<Record<ServiceCategory, RegExp>> = {
  OIL_CHANGE: /oil\s*(change|filter)|engine oil|තෙල් මාරු|எண்ணெய்/i,
  TYRES: /\bt[yi]res?\b|ටයර්|டயர்/i,
  BRAKES: /brakes?|තිරිංග|பிரேக்/i,
  FULL_SERVICE: /full service|පූර්ණ සේවාව|முழு சேவை/i,
  BATTERY: /batter(y|ies)|බැටරි|பேட்டரி/i,
  REPAIR: /repair|අලුත්වැඩියා|பழுது/i,
  WASH: /wash|සේදීම|கழுவ/i,
  AC: /air con|a\/c service/i,
};

export function validDay(value: string) {
  return (
    /^(19\d\d|20\d\d|21\d\d|2200)-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function dateOptions(text: string) {
  const days: string[] = [];
  function add(y: number, m: number, d: number) {
    const day = [y, ...[m, d].map((n) => String(n).padStart(2, '0'))].join('-');
    if (validDay(day)) days.push(day);
  }
  for (const m of text.matchAll(/\b(\d{4}|\d{1,2})[./: -]{1,2}([a-z]{3,9}|\d{1,2})[./: ,\-]+(\d{4}|\d{1,2})\b/gi)) {
    const a = Number(m[1]),
      b = Number(m[2]) || months.indexOf(m[2].slice(0, 3).toLowerCase()) + 1,
      c = Number(m[3]);
    if (a > 999) add(a, b, c);
    else if (c > 999) {
      add(c, b, a);
      if (/^\d+$/.test(m[2])) add(c, a, b);
    }
  }
  for (const m of text.matchAll(/\b([a-z]{3,9})\s+(\d\d?),?\s+(\d{4})\b/gi))
    add(+m[3], months.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  return unique(days);
}
const expiry =
  /expir(?:y|ation|es?)|\bexp\b|valid (?:up ?to|until|till|to|through)|\bto\b|අවසන්|කල් ඉකුත්|දක්වා|காலாவதி|வரை/i;
const next = /next|due (?:on|at)|මීළඟ|ඊළඟ|அடுத்த/i;
const odo = /\b(?:[o0]d[o0](?:meter)?|mileage|milage|meter reading|kms? run)(?=\b|\d)|ධාවන දුර|කිලෝමීටර්|ஓடிய தூரம்/i;
const numberWithUnit = /(\d{1,3}(?:,\d{3})+|\d{1,8})(\.\d+)?\s*(km(?:s)?|mi(?:les)?|කි\.මී|கி\.மீ)?/gi;
const ignored = /trip|range|km\s*\/|fuel|average|speed|remaining|rpm|distance to empty/i;
const money = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?/g;
const priceLabel =
  /grand total|net (?:amount|total)|total (?:amount|due)|amount (?:due|paid|payable)|\btotal\b|එකතුව|මුළු මුදල|மொத்தம்/i;

export function recognize(lines: Line[], forced?: ScanKind) {
  const text = lines.map((l) => l.text).join('\n');
  const personal = /driv(?:ing|er'?s?)\s+licen[sc]e|රියදුරු\s+බලපත්‍?ර|சாரதி அனுமதி|ஓட்டுநர் உரிமம்/i.test(text);
  const revenue =
    /(?:revenue|motor (?:car|vehicle))\s+licen[sc]e|ආදායම්?\s+බලපත්‍?ර|வருமான (?:அனுமதி|வரி)/i.test(text) ||
    // The other printed labels identify a Sri Lankan licence whose title was misread.
    (/validity period/i.test(text) && /unladen|number of seats|vehicle owner/i.test(text));
  const categories = (Object.keys(labels) as ServiceCategory[]).filter((k) => labels[k]!.test(text));
  const bill =
    /service (invoice|bill|date|receipt|record)|job (card|sheet)|සේවා බිල|சேவை ரசீது/i.test(text) ||
    ((categories.length > 0 || /garage|workshop|auto service|motors/i.test(text)) &&
      (priceLabel.test(text) || /invoice|receipt|bill/i.test(text) || odo.test(text)));
  const bareDisplay = /^\s*\d{4,7}\s*$/.test(text);
  const isOther = /insurance|emission|certificate of registration|රක්ෂණ|காப்பீடு/i.test(text);
  const candidates: ScanKind[] = [];
  // Insurance certificates mention driving licences in their conditions.
  const policy = /certificate of insurance|period of cover|policy (?:number|no\b|holder)/i.test(text);
  if (personal && !policy) candidates.push('driver');
  if (revenue && !policy) candidates.push('licence');
  if (bill) candidates.push('service');
  if (!candidates.length && !isOther && (bareDisplay || odo.test(text) || /\d\s*(km|mi)\b(?!\s*\/)/i.test(text)))
    candidates.push('meter');
  const kind = forced ?? (candidates.length === 1 ? candidates[0] : undefined);
  const dates: string[] = [],
    readings: string[] = [],
    prices: string[] = [];
  const sources: Partial<Record<'mileage' | 'date' | 'cost', Line>> = {};
  let miles = false,
    nextKm = '',
    currency = '';
  const isLicence = kind === 'licence' || kind === 'driver';
  const cents = /\d,\d{3}\.\d\d\b/.test(text);
  for (const [i, line] of lines.entries()) {
    const s = line.text;
    const previous = lines[i - 1]?.text ?? '';
    const dateLabel = isLicence ? expiry : /(?:service|invoice|bill|job) date|^date\b|දිනය|தேதி/i;
    const match = dateLabel.exec(s);
    const ds = dateOptions(match ? s.slice(match.index) : s);
    if (match && !ds.length && dateOptions(s).length === 1 && !/issued|start|from/i.test(s)) ds.push(...dateOptions(s));
    if (
      (isLicence || kind === 'service') &&
      ds.length &&
      !next.test(s) &&
      !/birth|\bdob\b/i.test(s) &&
      (match ||
        (dateLabel.test(previous) && !dateOptions(previous).length) ||
        (kind === 'service' && !/due|expir|valid/i.test(s)))
    ) {
      dates.push(...ds);
      sources.date = line;
    }
    if (
      kind === 'service' &&
      priceLabel.test(s) &&
      !/sub[ -]?total|tax total|total tax|discount|balance|total (?:km|mileage)/i.test(s)
    ) {
      const after = s.slice(s.search(priceLabel)).match(money);
      const price = after?.[after.length - 1]?.replace(/,/g, '');
      // A total without cents on a bill that prints them has lost digits.
      if (price && +price <= 100_000_000 && (price.includes('.') || !cents)) {
        prices.push(price);
        currency = s.match(/\b(?:LKR|EUR|USD|INR|GBP|AUD|CAD|AED)\b|[$€£]/i)?.[0].toUpperCase() ?? '';
        sources.cost = line;
      }
    }
    if (kind !== 'meter' && kind !== 'service') continue;
    const marker = odo.exec(s);
    // A heading above a whole table row does not say which number is the reading.
    const labelledAbove = odo.test(previous) && !/\d{2}/.test(previous) && s.match(/\d[\d,]*/g)?.length === 1;
    const segment = marker ? s.slice(marker.index + marker[0].length).split(/trip|range|next service|fuel/i)[0] : s;
    const isNext =
      (next.test(s) && (!marker || next.test(s.slice(0, marker.index)))) ||
      (next.test(previous) && !/\d/.test(previous) && !marker);
    if (
      !marker &&
      (ignored.test(s) || dateOptions(s).length || (priceLabel.test(s) && !/total\s*[.:]?\s*\d+\s*km/i.test(s)))
    )
      continue;
    if (/\d[:/]\d|\d+,[0-9]{1,2}(?:\D|$)|\d{9,}/.test(segment)) continue;
    for (const m of segment.matchAll(numberWithUnit)) {
      if (m[2] || (!marker && !labelledAbove && !m[3] && !(kind === 'meter' && /^\s*\d{4,7}\s*$/.test(s)))) continue;
      if (/^\s*\//.test(segment.slice(m.index! + m[0].length))) continue;
      const value = +m[1].replace(/,/g, '');
      const mi = /^mi/i.test(m[3] ?? '');
      const km = mi ? Math.round(value * 1.609344) : value;
      if (km > 10_000_000) continue;
      if (isNext) {
        nextKm = String(km);
        continue;
      }
      if (!marker && ignored.test(previous) && !/\d/.test(previous)) continue;
      readings.push(String(km));
      miles ||= mi;
      sources.mileage = bareDisplay ? { ...line, confidence: 0 } : line;
    }
  }
  // Revenue licences print the expiry month in large type. It settles day and month
  // order, and a date that disagrees with it was misread.
  const heading = kind === 'licence' && text.match(/^\W*(?:\S+\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(20\d\d)\b/im);
  if (heading) {
    // Faint separators are often lost, as in "To 1403 2028".
    if (!dates.length) {
      const joined = lines.find((l) => /\bto\s+\d{4}\W{0,3}20\d\d\b/i.test(l.text));
      const [, d, m, y] = joined?.text.match(/\bto\s+(\d\d)(\d\d)\W{0,3}(20\d\d)\b/i) ?? [];
      if (joined && validDay([y, m, d].join('-'))) {
        dates.push([y, m, d].join('-'));
        sources.date = joined;
      }
    }
    const month = heading[2] + '-' + String(months.indexOf(heading[1].toLowerCase()) + 1).padStart(2, '0');
    dates.splice(0, dates.length, ...dates.filter((d) => d.startsWith(month)));
    if (!dates.length) delete sources.date;
  }
  // A date such as 31-12-2027 can look like an older numeric registration.
  const plateText = lines
    .filter((l) => !dateOptions(l.text).length && !odo.test(l.text) && !priceLabel.test(l.text))
    .map((l) => l.text)
    .join('\n')
    .toUpperCase();
  const plate =
    kind === 'driver' || kind === 'meter'
      ? ''
      : (plateText
          .match(/\b(?:(?:WP|CP|SP|NP|EP|NW|NC|UP|SG)[ -]*)?[A-Z]{2,3}[ -]?\d{4}\b|\b\d{2,3}[- ](?:ශ්‍රී )?\d{4}\b/g)
          ?.find(
            (v) => !/^(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|LKR|ODO|KM|INV|NO|RS|EXP|TO|OF)[ -]?\d/i.test(v)
          )
          // Workshop systems often print the province without a space.
          ?.replace(/^(WP|CP|SP|NP|EP|NW|NC|UP|SG)(?=[A-Z]{2,3}[ -]?\d)/, '$1 ') ?? '');
  const garage = lines.find((l) =>
    /garage|motors|workshop|auto (service|care)|service (centre|center)|ගරාජ|கராஜ்/i.test(l.text)
  )?.text;
  const one = (values: string[]) => (unique(values).length === 1 ? values[0] : '');
  return {
    kind,
    categories,
    plate,
    detectedPlate: plate,
    garage: garage?.slice(0, 80) ?? '',
    nextKm,
    miles,
    currency,
    date: one(dates),
    dates: unique(dates),
    mileage: one(readings),
    readings: unique(readings),
    cost: one(prices),
    prices: unique(prices),
    sources,
    quote: /estimate|quotation|appointment|pro ?forma/i.test(text),
    issuer: text.match(/(?:issued by|issuer|issuing authority)\s*[:.-]?\s*([^\n]{1,120})/i)?.[1]?.trim() ?? '',
    reference: text.match(/(?:licen[sc]e (?:no|number)|ref(?:erence)?(?: no)?)\s*[.:#-]*\s*([\w/-]{3,80})/i)?.[1] ?? '',
  };
}
