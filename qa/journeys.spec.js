const { test, expect } = require('@playwright/test');
const { PDFDocument } = require('pdf-lib');
const { randomUUID, randomBytes } = require('node:crypto');

const staging = process.env.RIYALOG_STAGING === '1';
const api = staging ? 'https://riyalog-staging-api.vercel.app/api' : 'http://127.0.0.1:19644/api';
const vehicle = { name: 'QA Vitz', registrationNumber: 'QA1234', brand: 'Toyota', model: 'Vitz',
  year: 2020, vehicleType: 'CAR', mileage: 1000 };
const text = (page, value) => page.getByText(value, { exact: true }).filter({ visible: true }).last();
const pdfName = 'insurance.pdf';

async function pdfFile() {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('RiyaLog QA document');
  return { name: pdfName, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
}

async function session(page, language = 'en', token) {
  await page.addInitScript(({ language, token, vehicle }) => {
    localStorage['autocare:settings'] = JSON.stringify({ language, region: 'LK', onboarded: true });
    if (token) localStorage.authToken = token;
    else if (!localStorage['autocare:guestData']) {
      localStorage['autocare:guestData'] = JSON.stringify({ vehicles: [{ ...vehicle, id: 'qa' }] });
    }
  }, { language, token, vehicle });
}

async function pick(page, files, multiple = false) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByText(/PDF, JPG, PNG, WEBP, HEIC/).first().click();
  const input = await chooser;
  expect(input.isMultiple()).toBe(multiple);
  expect(await input.element().getAttribute('accept')).toContain('application/pdf');
  await input.setFiles(files);
}

async function openFile(page, label, buffer) {
  const popup = page.context().waitForEvent('page');
  await text(page, label).click();
  const tab = await popup;
  await expect(tab).toHaveURL(/^blob:/);
  const bytes = await page.evaluate(async url => {
    const response = await fetch(url);
    return [response.headers.get('Content-Type'), Array.from(new Uint8Array(await response.arrayBuffer()))];
  }, tab.url());
  expect(bytes).toEqual(['application/pdf', [...buffer]]);
  await tab.close();
}

test('guest wallet rejects invalid files, persists, opens and deletes a PDF', async ({ page }) => {
  await session(page);
  await page.goto('/home');
  await text(page, 'Documents').click();
  await text(page, 'Upload document').click();
  const hint = 'PDF, JPG, PNG, WEBP, HEIC or HEIF · up to 8 MB';
  const file = await pdfFile();
  await expect(text(page, hint)).toBeVisible();
  for (const buffer of [Buffer.from('plain text'), Buffer.concat([file.buffer, Buffer.alloc(8 * 1024 ** 2)])]) {
    await pick(page, { ...file, buffer });
    await expect(page.getByText(hint, { exact: true })).toHaveCount(2);
    await expect(text(page, 'PDF')).toHaveCount(0);
  }
  await pick(page, file);
  await expect(text(page, 'PDF')).toBeVisible();
  await text(page, 'Upload document').click();
  await expect(text(page, pdfName)).toBeVisible();
  await page.reload();
  await expect(text(page, 'PDF')).toBeVisible();
  await expect(text(page, /Uploaded .+/)).toBeVisible();
  await text(page, pdfName).click();
  await expect(text(page, 'PDF document')).toBeVisible();
  await openFile(page, 'Open file', file.buffer);
  await text(page, 'Delete').click();
  await expect(text(page, 'Delete this document?')).toBeVisible();
  await text(page, 'Delete').click();
  await expect(text(page, 'No documents yet')).toBeVisible();
});

for (const [language, hint, label, button] of [
  ['si', 'PDF, JPG, PNG, WEBP, HEIC හෝ HEIF · 8 MB දක්වා', 'PDF ලේඛනය', 'ගොනුව විවෘත කරන්න'],
  ['ta', 'PDF, JPG, PNG, WEBP, HEIC அல்லது HEIF · 8 MB வரை', 'PDF ஆவணம்', 'கோப்பைத் திற'],
]) {
  test('document translations ' + language, async ({ page }) => {
    await session(page, language);
    await page.goto('/documents/new/qa');
    await expect(text(page, hint)).toBeVisible();
    const file = await pdfFile();
    await pick(page, file);
    await expect(text(page, 'PDF')).toBeVisible();
    await text(page, language === 'si' ? 'ලේඛනයක් උඩුගත කරන්න' : 'ஆவணத்தைப் பதிவேற்று').click();
    await expect(text(page, 'PDF')).toHaveCount(0);
    await page.goto('/documents');
    await text(page, pdfName).click();
    await expect(text(page, label)).toBeVisible();
    await openFile(page, button, file.buffer);
  });
}

test('guest can reach vehicle, service, reminders, expenses and plan screens', async ({ page }) => {
  test.setTimeout(150000);
  await session(page);
  for (const [path, heading] of [
    ['/home', 'QA1234'], ['/vehicles', /QA1234/], ['/vehicles/qa', /QA1234/],
    ['/service/new?vehicleId=qa', 'Add service record'], ['/reminders', 'Reminders'],
    ['/expenses', 'Expenses & reports'], ['/profile/plan', /Home Plus/],
  ]) {
    await page.goto(path);
    await expect(text(page, heading), path).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/NaN|Something went wrong|Uncaught Error/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

/** The API allows 300 requests a minute, and the whole suite comes from one address. */
async function roomForRequests(request) {
  const header = (await request.get(api + '/billing/prices')).headers().ratelimit ?? '';
  const [remaining, reset] = ['remaining', 'reset'].map((key) => Number(header.match(new RegExp(key + '=(\\d+)'))?.[1]));
  if (!(remaining < 160)) return;
  const wait = (reset + 1) * 1000;
  test.setTimeout(test.info().timeout + wait);
  await new Promise((resolve) => setTimeout(resolve, wait));
}

test('production preview shows current prices with checkout unavailable', async ({ page }) => {
  await session(page);
  await page.goto('/profile/plan');
  await expect(text(page, 'LKR 590')).toBeVisible();
  await expect(text(page, 'LKR 1,290')).toBeVisible();
  await expect(text(page, 'Most popular')).toBeVisible();
  await page.getByRole('radio', { name: 'Yearly' }).click();
  await expect(text(page, 'LKR 5,900')).toBeVisible();
  await expect(text(page, 'LKR 12,900')).toBeVisible();
  await expect(page.getByText(/Continue to PayHere|Choose Home yearly|Start free trial/)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

async function withAccount(request, run) {
  await roomForRequests(request);
  const password = randomUUID() + 'Q!9';
  const email = 'riyalog-qa-' + randomUUID() + '@example.invalid';
  // The isolated local API trusts loopback proxy headers for test accounts only.
  // Staging receives no forwarded address.
  const bytes = randomBytes(2);
  const headersForRegistration = staging ? {} : { 'X-Forwarded-For': '198.18.' + bytes[0] + '.' + bytes[1] };
  const registration = await request.post(api + '/auth/register', {
    headers: headersForRegistration,
    data: { name: 'QA Disposable', email, password }, maxRedirects: 0,
  });
  expect(registration.status()).toBe(201);
  const { token, user } = await registration.json();
  const headers = { Authorization: 'Bearer ' + token };
  async function call(path, method = 'GET', data, status = 200) {
    const response = await request.fetch(api + path, { method, headers, data, maxRedirects: 0 });
    expect([].concat(status), method + ' ' + path).toContain(response.status());
    if (response.headers()['content-type']?.includes('application/json')) return response.json();
  }
  try {
    const { vehicle: created } = await call('/vehicles', 'POST', vehicle, 201);
    await run({ token, user, call, path: '/vehicles/' + created.id });
  } finally {
    await call('/auth/me', 'DELETE', { password });
  }
}

test('subscription cards contain all features without covering adjacent plans', async ({ page }) => {
  await session(page);
  await page.goto('/profile/plan');
  const cards = page.getByTestId('subscription-plan-card');
  await expect(cards).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  for (const card of await cards.all()) {
    await expect(card).toBeVisible();
    expect(await card.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
  }
  const footers = page.getByTestId('subscription-plan-footer');
  await expect(footers).toHaveCount(3);
  if (page.viewportSize().width >= 1200) {
    const features = await page.getByTestId('subscription-plan-features').all();
    await expect.poll(async () => {
      const tops = await Promise.all(features.map(async (feature) => (await feature.boundingBox()).y));
      return Math.max(...tops) - Math.min(...tops);
    }).toBeLessThanOrEqual(1);
    const tops = await Promise.all((await footers.all()).map(async (footer) => (await footer.boundingBox()).y));
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  }
  const [free, home, plus] = await Promise.all((await cards.all()).map(card => card.boundingBox()));
  for (const [first, second] of [[free, home], [home, plus]]) {
    if (page.viewportSize().width >= 1200) {
      expect(first.x + first.width).toBeLessThan(second.x);
    } else {
      expect(first.y + first.height).toBeLessThan(second.y);
    }
  }
});

test('signed-in wallet loads a private file on demand and opens the saved bytes', async ({ page, request }) => {
  await withAccount(request, async ({ call, token, path, user }) => {
    const limit = staging ? 1 : page.viewportSize().width === 390 ? 5 : 3;
    if (!staging) {
      const { PrismaClient } = require('../autocare-be/node_modules/@prisma/client');
      const db = new PrismaClient({ datasourceUrl: process.env.QA_DATABASE_URL });
      const until = new Date(Date.now() + 3600000);
      try {
        await db.user.update({ where: { id: user.id }, data: {
          proUntil: until, homePlusUntil: limit === 5 ? until : null,
        } });
      } finally { await db.$disconnect(); }
    }
    await session(page, 'en', token);
    await page.goto('/home');
    await expect(text(page, 'QA1234')).toBeVisible();
    await text(page, 'Documents').click();
    await text(page, 'Upload document').click();
    const pdf = await pdfFile();
    const image = { name: 'photo.png', mimeType: 'image/png', buffer: await page.screenshot() };
    await expect(text(page, limit === 1 ? /Free: 1 photo/ : new RegExp('up to ' + limit + ' photos'))).toBeVisible();
    await pick(page, limit === 1 ? pdf : [image, pdf], limit > 1);
    await expect(text(page, 'PDF')).toBeVisible();
    await text(page, 'Upload document').click();
    // The list shows a moment before the address leaves the upload form.
    await expect(page).not.toHaveURL(/documents\/new/);
    await expect(text(page, pdfName)).toBeVisible();
    await page.reload();
    await expect(text(page, pdfName)).toBeVisible();
    if (limit > 1) await expect(text(page, image.name)).toBeVisible();
    const { documents } = await call(path + '/documents');
    expect(documents).toHaveLength(limit === 1 ? 1 : 2);
    expect(new Set(documents.map(d => d.attachmentGroupId)).size).toBe(1);
    expect(documents.every(d => !('fileData' in d))).toBe(true);
    const detail = api + path + '/documents/' + documents.find(d => d.fileName === pdfName).id;
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    await page.route(detail, async route => { await wait; await route.continue(); });
    const fetching = page.waitForRequest(detail);
    await text(page, pdfName).click();
    try {
      await fetching;
      await expect(page.getByRole('progressbar').first()).toBeVisible();
    } finally { release(); }
    await expect(text(page, 'PDF document')).toBeVisible();
    await openFile(page, 'Open file', pdf.buffer);

    if (!staging) {
      if (limit === 5) {
        const renewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        const plans = [
          { plan: 'home', period: 'month', amount: 590 },
          { plan: 'homePlus', period: 'month', amount: 1290 },
        ];
        const status = { available: true, test: true, currency: 'LKR', plans,
          subscription: { ...plans[1], currency: 'LKR', renews: true, paidUntil: renewal, paymentFailed: false, change: null },
          blocked: 'subscribed', accessUntil: renewal };
        const cors = { 'access-control-allow-origin': 'http://localhost:19645',
          'access-control-allow-headers': 'authorization, content-type',
          'access-control-allow-methods': 'GET, POST, OPTIONS' };
        await page.route('**/api/billing/dodo**', route => route.fulfill(route.request().method() === 'OPTIONS'
          ? { status: 204, headers: cors }
          : { status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(status) }));
      }
      await page.goto('/profile/plan');
      const cards = page.getByTestId('subscription-plan-card');
      await expect(cards).toHaveCount(limit === 5 ? 1 : 2);
      await expect(cards.last()).toContainText('RiyaLog Home Plus');
      if (limit === 5) {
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
        const changeRequest = page.waitForRequest(request => request.url().endsWith('/billing/dodo/change-plan'));
        await offer.getByRole('button', { name: 'Switch to Home at renewal' }).click();
        expect((await changeRequest).postDataJSON()).toEqual({ plan: 'home', platform: 'web' });
      }
    }
  });
});

test('a free trial takes a card first, renews by itself and can move to a paid plan', async ({ page, request }) => {
  test.skip(staging, 'The payment provider is simulated');
  await withAccount(request, async ({ token }) => {
    const until = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const plans = [['home', 'month', 590], ['home', 'year', 5900], ['homePlus', 'month', 1290], ['homePlus', 'year', 12900]]
      .map(([plan, period, amount]) => ({ plan, period, amount }));
    const free = { available: true, test: true, currency: 'LKR', plans, subscription: null, pending: false, blocked: null,
      accessUntil: null, trialUntil: null, trialOffer: { days: 30 } };
    const trialing = { ...free, trialOffer: null, trialUntil: until, accessUntil: until, blocked: 'subscribed', subscription: {
      ...plans[0], currency: 'LKR', renews: true, paidUntil: until, trialEndsAt: until, changing: false, paymentFailed: false, change: null } };
    const checkoutUrl = 'https://checkout.dodopayments.com/session/qa';
    let status = free;
    const sent = [];
    const cors = { 'access-control-allow-origin': 'http://localhost:19645', 'access-control-allow-headers': 'authorization, content-type',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS' };
    const answer = (route, body) => route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    await page.route('**/api/billing/experience', route => answer(route, { onboardingEnabled: false, checklistEnabled: true, trialEnabled: true,
      trialDays: 30, trialAvailable: !status.subscription, trialPrice: { currency: 'LKR', amount: 590 },
      trialUntil: status.trialUntil, trialRenews: !!status.subscription }));
    await page.route('**/api/billing/dodo**', route => {
      const { pathname } = new URL(route.request().url());
      if (route.request().method() === 'POST' && /checkout$|change-plan$/.test(pathname)) {
        sent.push(route.request().postDataJSON());
        return answer(route, { checkoutUrl });
      }
      return answer(route, status);
    });
    await page.route(checkoutUrl, route => route.fulfill({ contentType: 'text/html', body: 'Payment page' }));

    await session(page, 'en', token);
    await page.goto('/home');
    await expect(page.getByText(/Add a bank card and pay LKR 0 today.*LKR 590 per month until you cancel/)).toBeVisible();
    await page.getByRole('button', { name: 'Start free trial' }).click();
    const sheet = page.getByRole('dialog', { name: 'Start 30-day free trial' });
    await expect(sheet).toContainText('You are charged LKR 0 today');
    await sheet.getByRole('textbox').last().fill('0771234567');
    await sheet.getByRole('button', { name: 'Continue to add your card' }).click();
    await page.waitForURL(checkoutUrl);
    expect(sent.pop()).toEqual({ plan: 'home', period: 'month', phone: '0771234567', platform: 'web', trial: true });

    status = trialing;
    await page.goto('/profile/plan?payment=returned');
    await expect(page.getByText(/^Free trial until .* Then LKR 590 per month, renewed automatically/)).toBeVisible();
    await text(page, 'Yearly').click();
    await expect(page.getByRole('button', { name: 'Start Home (Yearly) now' })).toBeVisible();
    await page.getByRole('button', { name: 'Start Home Plus (Yearly) now' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Start Home Plus (Yearly) now' });
    await expect(confirmation).toContainText('You pay LKR 12,900 per year now');
    await confirmation.getByRole('button', { name: 'Continue to payment' }).click();
    await page.waitForURL(checkoutUrl);
    expect(sent.pop()).toEqual({ plan: 'homePlus', period: 'year', platform: 'web' });

    // A cancelled trial leaves every plan open to buy.
    status = { ...trialing, blocked: null, subscription: { ...trialing.subscription, renews: false } };
    await page.goto('/profile/plan');
    await expect(page.getByText(/It will not renew and you will not be charged/)).toBeVisible();
    await text(page, 'Yearly').click();
    for (const name of ['Resume renewal', 'Choose Home yearly', 'Choose Home Plus yearly']) {
      await expect(page.getByRole('button', { name })).toBeVisible();
    }
    // So does a trial from before a card was needed.
    status = { ...free, trialOffer: null, trialUntil: until, accessUntil: until };
    await page.reload();
    await expect(page.getByText(/You can move to a paid plan now/)).toBeVisible();
    await text(page, 'Yearly').click();
    await expect(page.getByRole('button', { name: 'Choose Home yearly' })).toBeVisible();
  });
});

test('service, reminders, expenses and concurrent Free uploads', async ({ request }, info) => {
  test.skip(info.project.name !== 'chrome-1440');
  await withAccount(request, async ({ path, call }) => {
    const date = '2026-12-01';
    for (const [type, key, data, change] of [
      ['records', 'record', { serviceType: 'Oil change', serviceDate: date, cost: 750, mileage: 1200 }, { notes: 'QA notes' }],
      ['expenses', 'expense', { category: 'FUEL', date, amount: 1200 }, { amount: 1300 }],
      ['reminders', 'reminder', { title: 'QA service', triggerType: 'DATE', dueDate: date }, { completed: true }],
    ]) {
      const route = path + '/' + type;
      const created = (await call(route, 'POST', data, 201))[key];
      expect(created).toMatchObject(data);
      const item = route + '/' + created.id;
      const updated = (await call(item, 'PATCH', change))[key];
      if (key === 'reminder') expect(updated.completedAt).toBeTruthy();
      else expect(updated).toMatchObject(change);
      await call(item, 'DELETE', undefined, 204);
    }
    const file = await pdfFile();
    const data = { type: 'OTHER', mimeType: file.mimeType, fileName: 'folder/qa.pdf',
      fileData: 'data:application/pdf;base64,' + file.buffer.toString('base64'), attachmentGroupId: randomUUID() };
    const route = path + '/documents';
    await call(route, 'POST', { ...data, mimeType: 'image/jpeg' }, 400);
    const results = await Promise.all([1, 2].map(() => call(route, 'POST', data, [201, 403])));
    expect(results.find(r => r.document).document.fileName).toBe('qa.pdf');
    expect(results.find(r => r.code)).toMatchObject({ code: 'ATTACHMENT_LIMIT', limit: 1 });
    expect((await call(route)).documents).toHaveLength(1);
  });
});

test('generated service reminder opens vehicle and service actions', async ({ page }) => {
  await page.addInitScript(vehicle => {
    localStorage['autocare:guestData'] = JSON.stringify({
      vehicles: [{ ...vehicle, mileage: 5800, id: 'qa' }],
      records: [{ id: 'service', vehicleId: 'qa', serviceType: 'Oil change', mileage: 1000, serviceDate: '2026-01-01', cost: 500 }],
    });
  }, vehicle);
  await session(page);
  await page.goto('/reminders');
  await text(page, 'Service due').click();
  await expect(text(page, 'Edit vehicle')).toBeVisible();
  await text(page, 'Add service record').click();
  await expect(page).toHaveURL(/service\/new/);
});

test('guest PNG thumbnail and detail preview both decode', async ({ page }) => {
  await session(page);
  await page.goto('/home');
  await text(page, 'Documents').click();
  await text(page, 'Upload document').click();
  const name = 'vehicle.png';
  await pick(page, { name, mimeType: 'image/png', buffer: await page.screenshot() });
  await text(page, 'Replace photo').waitFor();
  await text(page, 'Upload document').click();
  await text(page, name).waitFor();
  const images = page.locator('img[src^="data:image/png"]');
  const decoded = () => images.evaluateAll(list => list.filter(img => img.naturalWidth > 0).length);
  await expect.poll(decoded).toBeGreaterThanOrEqual(1);
  await text(page, name).click();
  await expect.poll(decoded).toBeGreaterThanOrEqual(2);
});

/** Provider responses are simulated: the cards follow the billing switch and sell the period that is shown. */
async function checkPlanCards(page) {
  const plans = [['home', 'month', 590], ['home', 'year', 5900], ['homePlus', 'month', 1290], ['homePlus', 'year', 12900]]
    .map(([plan, period, amount]) => ({ plan, period, amount }));
  const status = { available: true, test: true, currency: 'LKR', plans, subscription: null, blocked: null };
  const cors = { 'access-control-allow-origin': 'http://localhost:19645',
    'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
  await page.route('**/api/billing/dodo**', route => route.fulfill(route.request().method() === 'OPTIONS'
    ? { status: 204, headers: cors }
    : { status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(status) }));
  await page.goto('/profile/plan');
  const [, home, plus] = [0, 1, 2].map(i => page.getByTestId('subscription-plan-card').nth(i));
  await expect(page.getByRole('radio', { name: 'Monthly' })).toBeChecked();
  await expect(home).toContainText('LKR 590/ month');
  await expect(plus).toContainText('LKR 1,290/ month');
  await page.getByRole('radio', { name: 'Yearly' }).click();
  await expect(home).toContainText('LKR 5,900/ year');
  await expect(home).toContainText('Save LKR 1,180 a year');
  await expect(plus).toContainText('LKR 12,900/ year');
  const interest = page.waitForRequest(r => r.url().endsWith('/billing/dodo/interest') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Choose Home Plus yearly' }).click();
  expect((await interest).postDataJSON()).toEqual({ plan: 'homePlus', period: 'year' });
  const contact = page.getByRole('dialog', { name: 'Your contact details' });
  await expect(contact).toContainText('LKR 12,900 per year');
  await expect(contact).toContainText('Renews automatically until you cancel.');
  await contact.getByRole('button', { name: 'Close' }).click();
  await expect(contact).not.toBeVisible();
}

// One checkout per viewport, within the five-registration budget.
test('prepaid checkout only activates after confirmation', async ({ page, request }) => {
  await withAccount(request, async ({ token, call }) => {
    await session(page, 'en', token);
    // Stays on the same page load: the API allows 300 requests a minute for the whole run.
    if (staging) await page.goto('/profile/plan');
    else await checkPlanCards(page);
    await expect(text(page, 'Test prepaid access')).toBeVisible();
    const base = '/billing/lite';
    const status = await call(base);
    await call(base, 'POST', { offer: 'homeMonth', amount: '1.00' }, 400);
    if (status.simulation) {
      await text(page, 'Home · 1 month · LKR 390').click();
      await text(page, 'Start simulation').click();
      await text(page, 'Simulate failure').click();
      await expect(text(page, /Payment failed · Home/)).toBeVisible();
      await text(page, 'Home · 1 year · LKR 3,900').click();
      await text(page, 'Start simulation').click();
      await text(page, 'Cancel simulation').click();
      await expect(text(page, /Cancelled · Home/)).toBeVisible();
      expect((await call('/vehicles')).plan).toBe('free');
      await text(page, 'Home Plus · 1 year · LKR 9,900').click();
      await text(page, 'Start simulation').click();
      await text(page, 'Simulate success').click();
      await expect(text(page, /Payment confirmed · Home Plus/)).toBeVisible();
      await expect(text(page, /1 \/ 10/)).toBeVisible();
      expect((await call('/vehicles')).attachmentPolicy.limit).toBe(5);
      return;
    }
    if (staging) {
      // Never submit merchant forms from unattended CI.
      await text(page, 'Home · 1 month · LKR 390').click();
      await expect(text(page, 'Continue to PayHere')).toBeVisible();
      return;
    }
    const { createHash } = require('node:crypto');
    const md5 = v => createHash('md5').update(v).digest('hex').toUpperCase();
    const secret = md5('temporary-local-test-key');
    const billing = { firstName: 'QA', lastName: 'Fixture', phone: '0000000000', address: 'Test address', city: 'Colombo' };
    async function notify(id, amount, code, invalid = false) {
      const response = await request.post(api + base + '/notify', { form: {
        merchant_id: 'local-fixture', order_id: id, payhere_currency: 'LKR', payhere_amount: amount,
        status_code: code, md5sig: invalid ? '0'.repeat(32) : md5('local-fixture' + id + amount + 'LKR' + code + secret),
      } });
      return response.status();
    }
    // Intercept the hosted form locally. No card data or test orders leave the machine.
    await text(page, 'Home · 1 month · LKR 390').click();
    const inputs = page.locator('input:visible');
    await expect(inputs).toHaveCount(5);
    for (const [index, value] of Object.values(billing).entries()) await inputs.nth(index).fill(value);
    const sandbox = 'https://sandbox.payhere.lk/pay/checkout';
    await page.route(sandbox, route => route.fulfill({ contentType: 'text/html', body: 'Test checkout' }));
    const post = page.waitForRequest(sandbox);
    await text(page, 'Continue to PayHere').click();
    const form = new URLSearchParams((await post).postData());
    expect(form.get('amount')).toBe('390.00');
    expect(form.has('recurrence')).toBe(false);
    expect(form.get('return_url')).toBe('https://stag.riyalog.com/profile/plan?lite=returned');
    expect(await notify(form.get('order_id'), '390.00', '-1')).toBe(200);
    for (const [offer, amount, code] of [['homeMonth', '390.00', '-1'], ['homeYear', '3900.00', '-2'],
      ['plusMonth', '990.00', '2'], ['plusYear', '9900.00', '2']]) {
      const body = { offer, billing };
      const { fields, action } = await call(base, 'POST', body, 201);
      expect(action).toBe('https://sandbox.payhere.lk/pay/checkout');
      const id = fields.order_id;
      expect(fields.amount).toBe(amount);
      expect(fields.hash).toBe(md5('local-fixture' + id + amount + 'LKR' + secret));
      expect(fields).not.toHaveProperty('recurrence');
      expect(fields).not.toHaveProperty('duration');
      expect(fields.notify_url).toBe('https://riyalog-staging-api.vercel.app/api/billing/lite/notify');
      await call(base, 'POST', body, 409);
      await call(base + '/simulate', 'POST', { id, code: '2' }, 404);
      expect(await notify(id, '1.00', '2')).toBe(403);
      expect(await notify(id, amount, '2', true)).toBe(403);
      expect(await notify(id, amount, '0')).toBe(200);
      expect((await call('/vehicles')).plan).toBe('free');
      expect(await notify(id, amount, code)).toBe(200);
      const result = (await call(base)).orders[0];
      expect(result.status).toBe(code === '2' ? 'PAID' : code === '-1' ? 'CANCELLED' : 'FAILED');
      if (code === '2') {
        expect(await notify(id, amount, code)).toBe(200);
        expect((await call(base)).orders[0].paidUntil).toBe(result.paidUntil);
        expect((await call('/vehicles')).attachmentPolicy.limit).toBe(5);
        expect(await notify(id, amount, '-3')).toBe(200);
        expect((await call('/vehicles')).plan).toBe('free');
      }
    }
  });
});
