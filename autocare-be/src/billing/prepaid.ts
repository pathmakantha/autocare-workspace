// A price change needs a new order mode so old callbacks retain their original amount.
export const offers = {
  homeMonth: { title: 'RiyaLog Home', amount: '390.00', months: 1, plus: false },
  homeYear: { title: 'RiyaLog Home', amount: '3900.00', months: 12, plus: false },
  plusMonth: { title: 'RiyaLog Home Plus', amount: '990.00', months: 1, plus: true },
  plusYear: { title: 'RiyaLog Home Plus', amount: '9900.00', months: 12, plus: true },
} as const;
export type Offer = keyof typeof offers;

// Clamp a calendar renewal to the last day of shorter months.
export function expiry(start: Date, months: number) {
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + months + 1, 0);
  end.setUTCDate(Math.min(day, end.getUTCDate()));
  return end;
}

export function stagingBilling() {
  if (process.env.RIYALOG_LITE_STAGE !== '1') return false;
  if (process.env.VERCEL) {
    return process.env.VERCEL_PROJECT_ID === 'prj_Zc0RGknoTuiQ1LegdZ3R4dA2sYv7' ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL === 'riyalog-staging-api.vercel.app';
  }
  return process.env.NODE_ENV !== 'production';
}
