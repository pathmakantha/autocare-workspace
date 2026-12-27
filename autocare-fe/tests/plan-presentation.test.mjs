import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planPresentation } from '../src/domain/planPresentation.ts';

for (const [monthly, annual] of [[590, 5900], [1290, 12900], [2.99, 29.9], [5.99, 59.9]]) {
  test(`monthly ${monthly}, annual ${annual}: preserve actual charges and savings`, () => {
    const result = planPresentation([{ period: 'year', amount: annual }, { period: 'month', amount: monthly }]);
    assert.equal(result.primary.amount, monthly);
    assert.equal(result.annual.amount, annual);
    assert.ok(Math.abs(result.annualSavings - monthly * 2) < 0.005);
    assert.equal(result.savesTwoMonths, true);
  });
}

test('current annual subscription is presented as an annual charge only', () => {
  const result = planPresentation([{ period: 'year', amount: 5900 }]);
  assert.equal(result.primary.period, 'year');
  assert.equal(result.monthly, undefined);
  assert.equal(result.savesTwoMonths, false);
});

test('unavailable and differently priced plans do not make two-month claims', () => {
  assert.equal(planPresentation([]).primary, undefined);
  assert.equal(planPresentation([{ period: 'month', amount: 590 }]).savesTwoMonths, false);
  assert.equal(planPresentation([{ period: 'month', amount: 590 }, { period: 'year', amount: 7080 }]).annualSavings, 0);
  assert.equal(planPresentation([{ period: 'month', amount: 590 }, { period: 'year', amount: 6500 }]).savesTwoMonths, false);
});
