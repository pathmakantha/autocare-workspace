// Creates the four RiyaLog subscription products in Dodo Payments, with the prices from
// src/billing/plans.ts: USD as the base price and LKR for Sri Lanka. Prints the product IDs
// for the API environment. It reuses products it created before, and never changes prices of
// existing ones.
//
//   yarn build
//   DODO_PAYMENTS_ENVIRONMENT=test_mode DODO_PAYMENTS_API_KEY=... node scripts/create-dodo-products.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { BILLING_PERIODS, LOCAL_COUNTRY, minorUnits, PAID_PLANS, planPrice } = require('../dist/billing/plans.js');

const host = { test_mode: 'https://test.dodopayments.com', live_mode: 'https://live.dodopayments.com' }[process.env.DODO_PAYMENTS_ENVIRONMENT];
const key = process.env.DODO_PAYMENTS_API_KEY;
if (!host || !key) {
  console.error('Set DODO_PAYMENTS_ENVIRONMENT (test_mode or live_mode) and DODO_PAYMENTS_API_KEY.');
  process.exit(1);
}

async function api(method, path, body) {
  const response = await fetch(host + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed with status ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response.json();
}

const existing = new Map();
for (let page = 0; ; page++) {
  const { items } = await api('GET', `/products?page_size=100&page_number=${page}`);
  for (const item of items) if (item.metadata?.riyalog_plan) existing.set(item.metadata.riyalog_plan, item.product_id);
  if (items.length < 100) break;
}

const lines = [];
for (const plan of PAID_PLANS) {
  for (const period of BILLING_PERIODS) {
    const id = `${plan}/${period}`;
    const name = `RiyaLog ${plan === 'homePlus' ? 'Home Plus' : 'Home'} (${period === 'year' ? 'yearly' : 'monthly'})`;
    let productId = existing.get(id);
    if (productId) console.log(`Already there: ${name}`);
    else {
      ({ product_id: productId } = await api('POST', '/products', {
        name,
        tax_category: 'saas',
        pricing_mode: 'by_country',
        metadata: { riyalog_plan: id },
        price: {
          type: 'recurring_price', currency: 'USD', price: minorUnits(planPrice('USD', plan, period)), discount: 0,
          purchasing_power_parity: false, tax_inclusive: false, trial_period_days: 0,
          payment_frequency_count: 1, payment_frequency_interval: period === 'year' ? 'Year' : 'Month',
          // Total length, not the billing cycle: renews until cancelled.
          subscription_period_count: 20, subscription_period_interval: 'Year',
        },
      }));
      console.log(`Created: ${name}`);
    }
    // Also completes a product whose LKR price failed on an earlier run.
    const { items } = await api('GET', `/products/${productId}/localized-prices`);
    if (!items.some((item) => item.country_code === LOCAL_COUNTRY)) {
      await api('POST', `/products/${productId}/localized-prices`, {
        country_code: LOCAL_COUNTRY, currency: 'LKR', amount: minorUnits(planPrice('LKR', plan, period)),
      });
    }
    lines.push(`DODO_PAYMENTS_PRODUCT_ID_${plan === 'homePlus' ? 'HOME_PLUS' : 'HOME'}_${period === 'year' ? 'YEARLY' : 'MONTHLY'}=${productId}`);
  }
}
console.log(`\nAdd these to the API environment:\n${lines.join('\n')}`);
