const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');

test('paid plan cards and Plus cancellation offer', async ({ page, request }) => {
  test.skip(process.env.RIYALOG_STAGING === '1', 'Uses only the isolated local QA API');
  const api = 'http://127.0.0.1:19644/api';
  const password = randomUUID() + 'Q!9';
  const registration = await request.post(api + '/auth/register', {
    data: { name: 'QA Disposable', email: `riyalog-qa-${randomUUID()}@example.invalid`, password },
  });
  expect(registration.status()).toBe(201);
  const { token } = await registration.json();
  let tier = 'homePlus';
  const renewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const plans = [
    { plan: 'home', period: 'month', amount: 590 },
    { plan: 'home', period: 'year', amount: 5900 },
    { plan: 'homePlus', period: 'month', amount: 1290 },
    { plan: 'homePlus', period: 'year', amount: 12900 },
  ];
  const billingStatus = () => ({ available: true, test: true, currency: 'LKR', plans,
    subscription: { ...plans.find((offer) => offer.plan === tier && offer.period === 'month'),
      currency: 'LKR', renews: true, paidUntil: renewal, paymentFailed: false, change: null },
    blocked: 'subscribed', accessUntil: renewal });
  const cors = { 'access-control-allow-origin': 'http://localhost:19645',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS' };

  try {
    await page.addInitScript((token) => {
      localStorage['autocare:settings'] = JSON.stringify({ language: 'en', region: 'LK', onboarded: true });
      localStorage.authToken = token;
    }, token);
    await page.route('**/api/vehicles', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      await route.fulfill({ response, json: { ...data, planTier: tier,
        vehicleLimit: tier === 'homePlus' ? 10 : 3, planLimits: { free: 1, home: 3, homePlus: 10 } } });
    });
    await page.route('**/api/billing/dodo**', async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' },
        body: JSON.stringify(billingStatus()) });
    });

    await page.goto('/profile/plan');
    const cards = page.getByTestId('subscription-plan-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('RiyaLog Home Plus');
    await page.getByRole('button', { name: 'Cancel subscription' }).click();
    const offer = page.getByRole('dialog', { name: 'Would Home work better for you?' });
    await expect(offer).toContainText('LKR 590 per month');
    await expect(offer).toContainText('3 vehicles');
    await offer.getByRole('button', { name: 'Keep Home Plus' }).click();
    await expect(offer).not.toBeVisible();

    await page.getByRole('button', { name: 'Cancel subscription' }).click();
    await offer.getByRole('button', { name: 'Continue to cancellation' }).click();
    const finalConfirmation = page.getByRole('dialog', { name: 'Cancel subscription' });
    await expect(finalConfirmation).toContainText('returns to Free');
    await finalConfirmation.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.getByRole('button', { name: 'Cancel subscription' }).click();
    const changeRequest = page.waitForRequest((request) => request.url().endsWith('/billing/dodo/change-plan'));
    await offer.getByRole('button', { name: 'Switch to Home at renewal' }).click();
    expect((await changeRequest).postDataJSON()).toEqual({ plan: 'home', platform: 'web' });

    tier = 'home';
    await page.reload();
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('RiyaLog Home');
    await expect(cards.nth(1)).toContainText('RiyaLog Home Plus');
    await expect(page.getByText('Free', { exact: true })).toHaveCount(0);
  } finally {
    const deleted = await request.delete(api + '/auth/me', {
      headers: { Authorization: `Bearer ${token}` }, data: { password },
    });
    expect(deleted.status()).toBe(200);
  }
});
