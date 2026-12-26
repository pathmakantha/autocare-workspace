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

test('agreed prices and vehicle limits', () => {
  assert.deepEqual(PLAN_PRICES, {
    LKR: { home: { month: 590, year: 5900 }, homePlus: { month: 1290, year: 12900 } },
    USD: { home: { month: 2.99, year: 29.9 }, homePlus: { month: 5.99, year: 59.9 } },
  });
  assert.deepEqual(DEFAULT_PLAN_LIMITS, { free: 1, home: 3, homePlus: 10 });
});

test('PayHere copy in the app quotes the Home price in every language', () => {
  const lines = read('autocare-fe/src/hooks/usePlanCopy.ts').split('\n').filter((line) => /LKR/.test(line));
  assert.equal(lines.length, 6);
  for (const line of lines) assert.ok(line.includes(`LKR ${PLAN_PRICES.LKR.home.month}`), line);
});

test('website quotes the API prices', () => {
  const pricing = read('autocare-landing/src/lib/planPrices.ts');
  for (const [currency, plans] of Object.entries(PLAN_PRICES)) {
    assert.ok(pricing.includes(`${currency}: { home: ${plans.home.month}, homePlus: ${plans.homePlus.month} }`), currency);
  }
  const months = Number(pricing.match(/annualBilledMonths = (\d+)/)[1]);
  for (const plans of Object.values(PLAN_PRICES)) {
    for (const plan of Object.values(plans)) assert.equal(Math.round(plan.month * months * 100), Math.round(plan.year * 100));
  }
});

test('PayHere sells Home at the LKR price and still accepts older LKR 990 renewals', () => {
  assert.equal(PRO_AMOUNT, '590.00');
  assert.ok(isProAmount(590) && isProAmount(990));
  assert.ok(!isProAmount(1) && !isProAmount(390));
});
