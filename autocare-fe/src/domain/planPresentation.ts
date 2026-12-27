type PriceOffer = { period: 'month' | 'year'; amount: number };

/** The storefront never invents a price or savings claim when an offer is missing. */
export function planPresentation<T extends PriceOffer>(offers: T[]) {
  const monthly = offers.find(offer => offer.period === 'month');
  const annual = offers.find(offer => offer.period === 'year');
  const annualSavings = monthly && annual ? Math.max(0, monthly.amount * 12 - annual.amount) : 0;
  return {
    monthly,
    annual,
    primary: monthly ?? annual,
    annualSavings,
    savesTwoMonths: !!(monthly && annual && Math.abs(monthly.amount * 10 - annual.amount) < 0.005 && annualSavings > 0),
  };
}
