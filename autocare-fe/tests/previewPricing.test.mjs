import test from 'node:test';
import assert from 'node:assert/strict';
import { PREVIEW_MONTHLY, ANNUAL_BILLED_MONTHS, previewPrices } from '../src/utils/previewPrices.ts';
import { PLAN_PRICES, annualBilledMonths } from '../../autocare-landing/src/lib/planPrices.ts';

test('app preview matches the website prices without a billing API', () => {
  assert.deepEqual(PREVIEW_MONTHLY, PLAN_PRICES);
  assert.equal(ANNUAL_BILLED_MONTHS, annualBilledMonths);
  for (const currency of ['LKR', 'USD']) {
    const result = previewPrices(currency);
    assert.equal(result.currency, currency);
    assert.deepEqual(result.plans, [
      { plan: 'home', period: 'month', amount: PLAN_PRICES[currency].home },
      { plan: 'home', period: 'year', amount: Number((PLAN_PRICES[currency].home * 10).toFixed(2)) },
      { plan: 'homePlus', period: 'month', amount: PLAN_PRICES[currency].homePlus },
      { plan: 'homePlus', period: 'year', amount: Number((PLAN_PRICES[currency].homePlus * 10).toFixed(2)) },
    ]);
  }
});
