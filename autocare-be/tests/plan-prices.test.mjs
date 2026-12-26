// The API, the app's plan copy and the website must quote the same prices and limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PLAN_PRICES } = require('../dist/billing/plans.js');
const { PRO_AMOUNT, isProAmount } = require('../dist/billing/payhere.js');
const { DEFAULT_PLAN_LIMITS } = require('../dist/utils/planEntitlement.js');
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const lkr = (amount) => `LKR ${amount.toLocaleString('en')}`;

test('agreed prices and vehicle limits', () => {
  assert.deepEqual(PLAN_PRICES, { home: { month: 390, year: 3900 }, homePlus: { month: 990, year: 9900 } });
  assert.deepEqual(DEFAULT_PLAN_LIMITS, { free: 1, home: 3, homePlus: 10 });
});

test('app plan copy quotes the API prices in every language', () => {
  const copy = read('autocare-fe/src/hooks/usePlanCopy.ts');
  for (const [key, plan] of [['upcomingProPrice', 'home'], ['homePlusPrice', 'homePlus']]) {
    const lines = copy.split('\n').filter((line) => line.trim().startsWith(`${key}:`));
    assert.equal(lines.length, 3, key);
    for (const line of lines) {
      const amounts = line.match(/LKR [\d,]+/g);
      assert.deepEqual(amounts, [lkr(PLAN_PRICES[plan].month), lkr(PLAN_PRICES[plan].year)], line);
    }
  }
  const monthly = copy.split('\n').filter((line) => /^\s*(proPrice|renewsMonthly):/.test(line));
  assert.equal(monthly.length, 6);
  for (const line of monthly) assert.ok(line.includes(lkr(PLAN_PRICES.home.month)), line);
});

test('website quotes the API prices', () => {
  const pricing = read('autocare-landing/src/components/sections/Pricing.tsx');
  assert.match(pricing, new RegExp(`'RiyaLog Home', monthly: ${PLAN_PRICES.home.month},`));
  assert.match(pricing, new RegExp(`'RiyaLog Home Plus', monthly: ${PLAN_PRICES.homePlus.month},`));
  const months = Number(pricing.match(/annualBilledMonths = (\d+)/)[1]);
  for (const plan of Object.values(PLAN_PRICES)) assert.equal(plan.month * months, plan.year);
});

test('PayHere sells Home at the same price and still accepts older LKR 990 renewals', () => {
  assert.equal(PRO_AMOUNT, '390.00');
  assert.ok(isProAmount(390) && isProAmount(990));
  assert.ok(!isProAmount(1) && !isProAmount(389));
});
