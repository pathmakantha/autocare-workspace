// Dodo Payments subscriptions. No network: API calls to Dodo are answered by the fake below.
// The end-to-end part writes to a throwaway PostgreSQL database and runs only when
// BILLING_TEST_DATABASE_URL points to one on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { lockTools } from './helpers/locks.mjs';
const require = createRequire(import.meta.url);

const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('BILLING_TEST_DATABASE_URL must be a local throwaway database');
}
const webhookKey = `whsec_${randomBytes(24).toString('base64')}`;
Object.assign(process.env, {
  NODE_ENV: 'test',
  JWT_SECRET: randomBytes(48).toString('hex'),
  DATABASE_URL: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  DATABASE_URL_UNPOOLED: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  RESEND_API_KEY: 'mail-key',
  MAIL_FROM: 'noreply@example.test',
  RIYALOG_WEB_ORIGIN: 'https://stag.riyalog.com',
  DODO_PAYMENTS_ENVIRONMENT: 'live_mode',
  DODO_PAYMENTS_API_KEY: 'key',
  DODO_PAYMENTS_WEBHOOK_KEY: webhookKey,
  DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY: 'pdt_home_m',
  DODO_PAYMENTS_PRODUCT_ID_HOME_YEARLY: 'pdt_home_y',
  DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_MONTHLY: 'pdt_plus_m',
  DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_YEARLY: 'pdt_plus_y',
});
for (const name of ['VERCEL', 'VERCEL_ENV', 'VERCEL_PROJECT_PRODUCTION_URL']) delete process.env[name];
const dodo = require('../dist/billing/dodo.js');

const signed = (body, { id = randomUUID(), at = Date.now(), key = webhookKey } = {}) => {
  const timestamp = String(Math.floor(at / 1000));
  const mac = createHmac('sha256', Buffer.from(key.slice(6), 'base64')).update(`${id}.${timestamp}.${body}`).digest('base64');
  return { id, timestamp, signature: `v1,${mac}` };
};

test('webhook signatures', async (t) => {
  const body = '{"type":"payment.succeeded"}';
  const check = (headers, raw = body) => dodo.validWebhook(webhookKey, headers, Buffer.from(raw));
  await t.test('agrees with the standardwebhooks reference library', () => {
    // Signature produced by standardwebhooks 1.x for this key, ID, time and body.
    const headers = { id: 'msg_p5jXN8AQM9LWM0D4loKWxJek', timestamp: '1614265330', signature: 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=' };
    assert.ok(dodo.validWebhook('whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw', headers, Buffer.from('{"test": 2432232314}'), 1614265330_000));
  });
  await t.test('accepts a valid one, also among rotated signatures', () => {
    const headers = signed(body);
    assert.ok(check(headers));
    assert.ok(check({ ...headers, signature: `v1,AAAA v1a,zzz ${headers.signature}` }));
  });
  await t.test('rejects changes, other keys, missing headers and old or future timestamps', () => {
    assert.ok(!check(signed(body), `${body} `));
    assert.ok(!check(signed(body, { key: `whsec_${randomBytes(24).toString('base64')}` })));
    assert.ok(!check({ ...signed(body), id: 'other' }));
    assert.ok(!check({ ...signed(body), signature: undefined }));
    assert.ok(!check(signed(body, { at: Date.now() - 6 * 60_000 })));
    assert.ok(!check(signed(body, { at: Date.now() + 6 * 60_000 })));
  });
});

test('test mode never runs on a production deployment', () => {
  const allowed = (env) => {
    const saved = { ...process.env };
    Object.assign(process.env, { DODO_PAYMENTS_ENVIRONMENT: 'test_mode' }, env);
    const config = dodo.dodoConfig();
    process.env = saved;
    return config?.mode ?? null;
  };
  assert.equal(allowed({}), 'dodo_test');
  assert.equal(allowed({ VERCEL: '1', VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'riyalog-staging-api.vercel.app' }), 'dodo_test');
  assert.equal(allowed({ VERCEL: '1', VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'autocare-be.vercel.app' }), null);
  assert.equal(allowed({ VERCEL: '1', VERCEL_ENV: 'preview' }), null);
  assert.equal(allowed({ NODE_ENV: 'production' }), null);
  assert.equal(allowed({ DODO_PAYMENTS_ENVIRONMENT: 'sandbox' }), null);
  assert.equal(allowed({ DODO_PAYMENTS_WEBHOOK_KEY: '' }), null);
});

test('PayHere sandbox cannot run on a production deployment', () => {
  const payhere = require('../dist/billing/payhere.js');
  const saved = { ...process.env };
  try {
    Object.assign(process.env, {
      PAYHERE_SANDBOX_MERCHANT_ID: 'test', PAYHERE_SANDBOX_MERCHANT_SECRET: 'test',
      PAYHERE_SANDBOX_APP_ID: 'test', PAYHERE_SANDBOX_APP_SECRET: 'test',
    });
    assert.ok(payhere.payHereConfig('sandbox'));
    Object.assign(process.env, { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'autocare-be.vercel.app' });
    assert.equal(payhere.payHereConfig('sandbox'), null);
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'riyalog-staging-api.vercel.app';
    assert.ok(payhere.payHereConfig('sandbox'));
  } finally {
    process.env = saved;
  }
});

test('only Dodo pages are accepted as checkout', () => {
  assert.ok(dodo.isDodoCheckoutUrl('https://checkout.dodopayments.com/session/cks_1'));
  for (const url of ['http://checkout.dodopayments.com/x', 'https://dodopayments.com.evil.test/x', 'https://evildodopayments.com/', 'javascript:alert(1)']) {
    assert.ok(!dodo.isDodoCheckoutUrl(url), url);
  }
});

// ---- End to end -------------------------------------------------------------------------

const DAY = 86_400_000;
const run = randomBytes(4).toString('hex'); // Keeps IDs unique when the database is reused.
process.env.ADMIN_EMAILS = `admin-${run}@example.test`;
const fake = { products: {}, sessions: new Map(), subscriptions: new Map(), payments: new Map(), customers: 0, down: false, calls: [], mails: [] };
const product = (usd, lkr, interval, price = {}, rest = {}) => ({
  pricing_mode: 'by_country', localized: [{ amount: lkr, currency: 'LKR', country_code: 'LK' }], ...rest,
  price: { type: 'recurring_price', currency: 'USD', price: usd, payment_frequency_count: 1, payment_frequency_interval: interval, trial_period_days: 0, discount: 0, ...price },
});
const resetProducts = () => { fake.products = {
  pdt_home_m: product(299, 59000, 'Month'), pdt_home_y: product(2990, 590000, 'Year'),
  pdt_plus_m: product(599, 129000, 'Month'), pdt_plus_y: product(5990, 1290000, 'Year'),
}; };
resetProducts();

function dodoApi(method, url, body) {
  if (fake.down) return [500, {}];
  const [, resource, id, action] = url.pathname.split('/');
  if (resource === 'products' && action) return [200, { items: fake.products[id].localized }];
  if (resource === 'products') return fake.products[id] ? [200, fake.products[id]] : [404, {}];
  if (resource === 'customers') return [200, { customer_id: `cus_${run}_${++fake.customers}` }];
  if (resource === 'checkouts' && !id) {
    const session = { id: `cks_${run}_${fake.sessions.size + 1}`, body, payment_id: null, payment_status: null, expired: false };
    fake.sessions.set(session.id, session);
    return [200, { session_id: session.id, checkout_url: `https://checkout.dodopayments.com/session/${session.id}` }];
  }
  if (resource === 'checkouts') {
    const session = fake.sessions.get(id);
    if (action !== 'expire') return [200, session];
    if (session.payment_id) return [409, {}];
    session.expired = true;
    return [200, {}];
  }
  if (resource === 'subscriptions') {
    const subscription = fake.subscriptions.get(id);
    if (!subscription) return [404, {}];
    if (action === 'change-plan' && method === 'DELETE') {
      delete subscription.pendingProduct;
      return [200, {}];
    }
    if (action === 'change-plan' && method === 'POST') {
      assert.equal(body.on_payment_failure, 'prevent_change');
      if (body.effective_at === 'immediately') {
        assert.equal(body.proration_billing_mode, subscription.trial_period_days ? 'full_immediately' : 'prorated_immediately_keep_cycle');
        if (subscription.linkPaid) return [409, {}];
        assert.equal(body.collect_via_payment_link, true);
        const payment_id = `pay_change_${run}_${++fake.customers}`;
        subscription.pendingProduct = body.product_id;
        return [200, { payment_id, payment_link: 'https://checkout.dodopayments.com/session/change', expires_on: new Date(Date.now() + 1800000).toISOString() }];
      }
      assert.equal(body.effective_at, 'next_billing_date');
      subscription.pendingProduct = body.product_id;
      return [200, {}];
    }
    if (method === 'PATCH') Object.assign(subscription, body);
    return [200, subscription];
  }
  if (resource === 'payments' && id) return fake.payments.has(id) ? [200, fake.payments.get(id)] : [404, {}];
  if (resource === 'payments') {
    const items = [...fake.payments.values()].filter((p) => p.subscription_id === url.searchParams.get('subscription_id') && !p.unlisted);
    return [200, { items: Number(url.searchParams.get('page_number')) ? [] : items }];
  }
  return [404, {}];
}

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input);
  if (url.hostname === 'api.resend.com') {
    fake.mails.push(JSON.parse(init.body));
    return new Response('{}', { status: fake.down ? 500 : 200 });
  }
  if (!url.hostname.endsWith('dodopayments.com')) return realFetch(input, init);
  assert.equal(url.hostname, 'live.dodopayments.com');
  assert.equal(init.headers.Authorization, 'Bearer key');
  fake.calls.push(`${init.method} ${url.pathname}`);
  const [status, json] = dodoApi(init.method, url, init.body && JSON.parse(init.body));
  return new Response(JSON.stringify(json), { status });
};

test('subscriptions end to end', { skip: databaseUrl ? false : 'BILLING_TEST_DATABASE_URL is not set' }, async (t) => {
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { cwd: new URL('../', import.meta.url), stdio: 'pipe', env: process.env });
  const prisma = require('../dist/prisma.js').default;
  const { signToken } = require('../dist/utils/jwt.js');
  const errors = t.mock.method(console, 'error', () => {});
  const server = require('../dist/app.js').createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => { server.close(); await prisma.$disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api/billing`;

  const newUser = (data = {}) => prisma.user.create({ data: { name: 'Test', email: `${randomUUID()}@example.test`, ...data } });
  let address = 0;
  const api = async (user, method, path, body, country) => {
    const response = await realFetch(base + path, {
      method,
      // Each call comes from its own address, so the per-address rate limit stays out of the way.
      headers: { 'X-Forwarded-For': `10.0.${++address >> 8}.${address & 255}`, 'Content-Type': 'application/json', ...(country ? { 'X-Vercel-IP-Country': country } : {}), ...(user ? { Authorization: `Bearer ${signToken({ userId: user.id, tokenVersion: 0 })}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json().catch(() => null) };
  };
  const checkout = (user, plan = 'home', period = 'month', platform = 'web') => api(user, 'POST', '/dodo/checkout', { plan, period, platform, phone: '077 123 4567' });
  const deliver = async (type, data, options) => {
    const body = JSON.stringify({ type, timestamp: new Date().toISOString(), business_id: 'b', data });
    const s = signed(body, options);
    const response = await realFetch(`${base}/dodo/webhook`, { method: 'POST', body, headers: {
      'Content-Type': 'application/json', 'webhook-id': s.id, 'webhook-timestamp': s.timestamp, 'webhook-signature': s.signature,
    } });
    return response.status;
  };
  const latestSession = () => [...fake.sessions.values()].at(-1);
  let count = 0;
  const pay = (subscription, from, days, extra = {}) => {
    const payment = {
      payment_id: `pay_${run}_${++count}`, status: 'succeeded', subscription_id: subscription.subscription_id, checkout_session_id: null,
      total_amount: 39000, currency: subscription.currency, refund_status: null, customer: subscription.customer, metadata: subscription.metadata,
      service_periods: [{ subscription_id: subscription.subscription_id, starts_at: new Date(from).toISOString(), ends_at: new Date(from + days * DAY).toISOString() }], ...extra,
    };
    fake.payments.set(payment.payment_id, payment);
    return payment;
  };
  const subscribe = (session, extra = {}) => {
    const subscription = {
      subscription_id: `sub_${run}_${++count}`, product_id: session.body.product_cart[0].product_id, quantity: 1, currency: session.body.billing_currency, status: 'active',
      cancel_at_next_billing_date: false, customer: session.body.customer, metadata: session.body.metadata, ...extra,
    };
    fake.subscriptions.set(subscription.subscription_id, subscription);
    return subscription;
  };
  const access = async (user) => prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { proUntil: true, homePlusUntil: true } });
  const start = Date.now() - 60_000;
  /** A user who has bought a plan, with the webhook already delivered. */
  const subscriber = async (plan = 'home', period = 'month') => {
    const user = await newUser();
    assert.equal((await checkout(user, plan, period)).status, 201);
    const session = latestSession();
    const subscription = subscribe(session);
    const payment = pay(subscription, start, 30, { checkout_session_id: session.id });
    Object.assign(session, { payment_id: payment.payment_id, payment_status: 'succeeded' });
    assert.equal(await deliver('payment.succeeded', payment), 200);
    return { user, session, subscription, payment };
  };
  const ends = (payment) => payment.service_periods[0].ends_at;

  await t.test('checkout needs a session and a known plan', async () => {
    const user = await newUser();
    assert.equal((await api(null, 'POST', '/dodo/checkout', {})).status, 401);
    assert.equal((await checkout(user, 'business')).status, 400);
    assert.equal((await api(null, 'GET', '/dodo')).status, 401);
  });

  await t.test('an event hint cannot bind an unrelated provider subscription', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const subscription = subscribe(session, { metadata: undefined });
    pay(subscription, start, 30, { metadata: undefined, checkout_session_id: null });
    const hinted = { ...subscription, metadata: session.body.metadata };
    assert.equal(await deliver('subscription.active', hinted), 200);
    assert.deepEqual(await access(user), { proUntil: null, homePlusUntil: null });
  });

  await t.test('checkout status links a paid subscription when metadata is absent', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const subscription = subscribe(session, { metadata: undefined });
    const payment = pay(subscription, start, 30, { metadata: undefined, checkout_session_id: null });
    Object.assign(session, { payment_id: payment.payment_id, payment_status: 'succeeded' });
    // The event identifies the checkout, while the retrieved objects omit the link.
    const hinted = { ...subscription, metadata: session.body.metadata };
    assert.equal(await deliver('subscription.active', hinted), 200);
    assert.equal((await access(user)).proUntil.toISOString(), ends(payment));
  });

  await t.test('subscription events can find a checkout through the payment session ID', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const subscription = subscribe(session, { metadata: undefined });
    const payment = pay(subscription, start, 30, { metadata: undefined, checkout_session_id: session.id });
    assert.equal(await deliver('subscription.active', subscription), 200);
    assert.equal((await access(user)).proUntil.toISOString(), ends(payment));
  });

  await t.test('retention failure does not stop the reminder job', async (subtest) => {
    const { sendReminderEmails } = require('../dist/controllers/reminderEmail.controller.js');
    const retention = require('../dist/billing/checkoutIntents.js');
    subtest.mock.method(retention, 'pruneCheckoutIntents', async () => { throw new Error('database unavailable'); });
    const secret = process.env.CRON_SECRET = randomUUID();
    const response = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json() { return this; } };
    await sendReminderEmails({ get: () => `Bearer ${secret}` }, response);
    assert.equal(response.statusCode, 200);
  });

  await t.test('checkout is created on the server for the right product and customer', async () => {
    const user = await newUser();
    const { data } = await checkout(user, 'homePlus', 'year');
    const { body } = latestSession();
    assert.match(data.checkoutUrl, /^https:\/\/checkout\.dodopayments\.com\//);
    assert.deepEqual(body.product_cart, [{ product_id: 'pdt_plus_y', quantity: 1 }]);
    assert.equal(body.return_url, 'https://stag.riyalog.com/profile/plan?payment=returned');
    assert.equal(body.billing_currency, 'LKR');
    const order = await prisma.proCheckout.findUnique({ where: { id: body.metadata.riyalog_checkout_id } });
    assert.deepEqual([order.userId, order.plan, order.period, order.customerId, order.status], [user.id, 'homePlus', 'year', body.customer.customer_id, 'PENDING']);
    assert.deepEqual(await access(user), { proUntil: null, homePlusUntil: null });
  });

  await t.test('Sri Lanka pays in LKR, everywhere else in USD', async () => {
    const prices = async (country) => (await api(null, 'GET', '/prices', undefined, country)).data;
    assert.deepEqual(await prices('LK'), { currency: 'LKR', plans: [
      { plan: 'home', period: 'month', amount: 590 }, { plan: 'home', period: 'year', amount: 5900 },
      { plan: 'homePlus', period: 'month', amount: 1290 }, { plan: 'homePlus', period: 'year', amount: 12900 },
    ] });
    assert.deepEqual((await prices('DE')).plans.map((p) => p.amount), [2.99, 29.9, 5.99, 59.9]);
    process.env.VERCEL = '1';
    assert.equal((await prices(undefined)).currency, 'USD', 'an unknown country never gets the local price');
    delete process.env.VERCEL;

    const user = await newUser();
    await api(user, 'POST', '/dodo/checkout', { plan: 'home', period: 'month', platform: 'web', phone: '0771234567' }, 'LK');
    assert.equal(latestSession().body.billing_currency, 'LKR');
    assert.deepEqual(latestSession().body.billing_address, { country: 'LK' });
    assert.equal(latestSession().body.feature_flags.allow_customer_editing_country, false);

    const abroad = await newUser();
    await api(abroad, 'POST', '/dodo/checkout', { plan: 'homePlus', period: 'month', platform: 'web', phone: '+44 20 7946 0000' }, 'GB');
    const session = latestSession();
    assert.equal(session.body.billing_currency, 'USD');
    assert.deepEqual(session.body.billing_address, { country: 'GB' });
    assert.equal(session.body.feature_flags.allow_customer_editing_country, false);
    await deliver('payment.succeeded', pay(subscribe(session), start, 30, { checkout_session_id: session.id }));
    const { data } = await api(abroad, 'GET', '/dodo', undefined, 'LK');
    assert.deepEqual([data.subscription.currency, data.subscription.amount], ['USD', 5.99], 'travelling does not change the price shown');
  });

  await t.test('localized payment currency wins over the subscription base currency', async () => {
    const user = await newUser();
    assert.equal((await checkout(user)).status, 201);
    const session = latestSession();
    const subscription = subscribe(session, { currency: 'USD', recurring_pre_tax_amount: 299 });
    const payment = pay(subscription, start, 30, { currency: 'LKR', checkout_session_id: session.id });
    assert.equal(await deliver('payment.succeeded', payment), 200);
    const { data } = await api(user, 'GET', '/dodo');
    assert.deepEqual([data.subscription.currency, data.subscription.amount], ['LKR', 590]);
    const row = await prisma.proCheckout.findFirst({ where: { userId: user.id }, select: { currency: true, recurringAmount: true } });
    assert.deepEqual(row, { currency: 'LKR', recurringAmount: null }, 'a USD amount is never stored as LKR');
  });

  await t.test('native checkout returns to the app', async () => {
    await checkout(await newUser(), 'home', 'month', 'native');
    assert.equal(latestSession().body.return_url, 'autocare://profile/plan?payment=returned');
  });

  await t.test('a dashboard price that differs from the app is refused', async () => {
    for (const wrong of [
      product(399, 59000, 'Month'), product(299, 39000, 'Month'), product(299, 59000, 'Year'),
      product(299, 59000, 'Month', { currency: 'LKR' }), product(299, 59000, 'Month', { trial_period_days: 7 }),
      product(299, 59000, 'Month', { purchasing_power_parity: true }),
      product(299, 59000, 'Month', {}, { localized: [] }), product(299, 59000, 'Month', {}, { pricing_mode: null }),
    ]) {
      fake.products.pdt_home_m = wrong;
      assert.equal((await checkout(await newUser())).status, 503);
    }
    resetProducts();
  });

  await t.test('Home payment unlocks Home until the end of the service period', async () => {
    const { user, payment } = await subscriber();
    assert.deepEqual(await access(user), { proUntil: new Date(ends(payment)), homePlusUntil: null });
    const { data } = await api(user, 'GET', '/dodo');
    assert.equal(data.subscription.plan, 'home');
    assert.equal(data.subscription.renews, true);
    assert.equal(data.blocked, 'subscribed');
  });

  await t.test('Home Plus payment unlocks Home Plus', async () => {
    const { user, payment } = await subscriber('homePlus', 'year');
    const until = new Date(ends(payment));
    assert.deepEqual(await access(user), { proUntil: until, homePlusUntil: until });
  });

  await t.test('upgrade requires the matching successful change payment and keeps the billing date', async () => {
    const { user, subscription, payment } = await subscriber();
    const result = await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', platform: 'web' });
    assert.equal(result.status, 200);
    assert.match(result.data.checkoutUrl, /checkout\.dodopayments\.com/);
    const order = await prisma.proCheckout.findFirstOrThrow({ where: { userId: user.id } });
    assert.equal((await access(user)).homePlusUntil, null);
    // A provider product change without the matching successful payment grants nothing.
    subscription.product_id = 'pdt_plus_m';
    const change = pay(subscription, start, 30, { payment_id: order.changePaymentId, status: 'failed' });
    await deliver('payment.failed', change);
    assert.equal((await access(user)).homePlusUntil, null);
    change.status = 'succeeded';
    await deliver('payment.succeeded', change);
    assert.deepEqual((await access(user)).homePlusUntil, new Date(ends(payment)));
    assert.equal((await api(user, 'GET', '/dodo')).data.subscription.plan, 'homePlus');
    await deliver('subscription.plan_changed', subscription);
    assert.equal((await api(user, 'GET', '/dodo')).data.subscription.plan, 'homePlus');
  });

  await t.test('a refunded upgrade stops Plus renewal and restores the paid Home period', async () => {
    const { user, subscription, payment } = await subscriber();
    await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', platform: 'web' });
    const order = await prisma.proCheckout.findFirstOrThrow({ where: { userId: user.id } });
    subscription.product_id = 'pdt_plus_m';
    const change = pay(subscription, start, 30, { payment_id: order.changePaymentId });
    await deliver('payment.succeeded', change);
    change.refund_status = 'full';
    await deliver('refund.succeeded', change);
    assert.equal(subscription.cancel_at_next_billing_date, true);
    assert.deepEqual(await access(user), { proUntil: new Date(ends(payment)), homePlusUntil: null });
    await deliver('subscription.updated', subscription);
    assert.equal((await access(user)).homePlusUntil, null);
  });

  // ---- Free trial with a card ----
  const freeTrial = (user, country) => api(user, 'POST', '/dodo/checkout', { plan: 'home', period: 'month', platform: 'web', phone: '0771234567', trial: true }, country);
  /** A user whose trial was confirmed by a webhook: a card on file and a payment of 0. */
  const trialist = async (extra = {}) => {
    const user = await newUser();
    assert.equal((await freeTrial(user)).status, 201);
    const session = latestSession();
    const days = session.body.subscription_data.trial_period_days;
    const until = new Date(Date.now() + days * DAY);
    const subscription = subscribe(session, { trial_period_days: days, has_payment_method: true, next_billing_date: until.toISOString(), ...extra });
    const zero = pay(subscription, Date.now(), days, { total_amount: 0, checkout_session_id: session.id, service_periods: [] });
    Object.assign(session, { payment_id: zero.payment_id, payment_status: 'succeeded' });
    assert.equal(await deliver('subscription.active', subscription), 200);
    return { user, session, subscription, until };
  };
  const person = (user) => prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const orderOf = (user) => prisma.proCheckout.findFirstOrThrow({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
  const billingStatus = async (user) => (await api(user, 'GET', '/dodo')).data;

  await t.test('a free trial asks for a card, charges nothing and renews into Home monthly', async () => {
    const user = await newUser();
    assert.deepEqual((await billingStatus(user)).trialOffer, { days: 30 });
    for (const [plan, period] of [['homePlus', 'month'], ['home', 'year']]) {
      assert.equal((await api(user, 'POST', '/dodo/checkout', { plan, period, platform: 'web', phone: '0771234567', trial: true })).status, 400);
    }
    assert.equal((await freeTrial(user)).status, 201);
    assert.deepEqual(latestSession().body.subscription_data, { trial_period_days: 30 });
    assert.deepEqual(latestSession().body.product_cart, [{ product_id: 'pdt_home_m', quantity: 1 }]);
    assert.equal((await person(user)).trialClaimedAt, null, 'opening the page does not use up the trial');
    assert.equal((await access(user)).proUntil, null);

    const trial = await trialist();
    const { proUntil, homePlusUntil, trialEndsAt, trialClaimedAt, manualPlanUntil } = await person(trial.user);
    assert.deepEqual([proUntil, trialEndsAt, homePlusUntil, manualPlanUntil], [trial.until, trial.until, null, null]);
    assert.ok(trialClaimedAt);
    const status = await billingStatus(trial.user);
    assert.equal(status.subscription.renews, true);
    assert.equal(status.subscription.trialEndsAt, trial.until.toISOString());
    assert.equal(status.trialOffer, null);
    assert.equal((await freeTrial(trial.user)).status, 409);

    // The first charge at the end of the trial carries on as an ordinary subscription.
    trial.subscription.next_billing_date = new Date(trial.until.getTime() + 30 * DAY).toISOString();
    const first = pay(trial.subscription, trial.until.getTime(), 30);
    await deliver('subscription.renewed', trial.subscription);
    assert.equal((await access(trial.user)).proUntil.toISOString(), ends(first));
    assert.equal((await billingStatus(trial.user)).subscription.trialEndsAt, null);
  });

  await t.test('an ordinary checkout has no trial', async () => {
    await checkout(await newUser());
    assert.equal(latestSession().body.subscription_data, undefined);
  });

  await t.test('no trial without a card, for other lengths, or from a checkout that did not ask for one', async () => {
    for (const extra of [{ has_payment_method: false }, { trial_period_days: 90 }, { status: 'on_hold' }, { next_billing_date: null }]) {
      const { user } = await trialist(extra);
      assert.equal((await access(user)).proUntil, null, JSON.stringify(extra));
    }
    const user = await newUser();
    await checkout(user);
    const subscription = subscribe(latestSession(), { trial_period_days: 30, has_payment_method: true, next_billing_date: new Date(Date.now() + 30 * DAY).toISOString() });
    await deliver('subscription.active', subscription);
    assert.equal((await access(user)).proUntil, null);
    // A later billing date does not stretch the free period.
    const long = await trialist({ next_billing_date: new Date(Date.now() + 300 * DAY).toISOString() });
    assert.ok((await access(long.user)).proUntil <= new Date(Date.now() + 31 * DAY));
  });

  await t.test('a product that skips the card or charges for the trial is refused', async () => {
    for (const price of [{ trial_payment_method_optional: true }, { trial_amount: 100 }]) {
      fake.products.pdt_home_m = product(299, 59000, 'Month', price);
      assert.equal((await freeTrial(await newUser())).status, 503);
    }
    resetProducts();
  });

  await t.test('a trial that is cancelled is never charged and lasts to its end', async () => {
    const { user, subscription, until } = await trialist();
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 200);
    assert.equal(subscription.cancel_at_next_billing_date, true);
    assert.deepEqual((await access(user)).proUntil, until);
    const status = await billingStatus(user);
    assert.deepEqual([status.subscription.renews, status.blocked], [false, null]);
    // It can be resumed, or replaced by a paid plan.
    assert.equal((await api(user, 'POST', '/dodo/resume')).status, 200);
    assert.equal(subscription.cancel_at_next_billing_date, false);
    await api(user, 'DELETE', '/dodo');
    assert.equal((await freeTrial(user)).status, 409);
    assert.equal((await checkout(user, 'homePlus')).status, 201);
    const session = latestSession();
    assert.equal(session.body.subscription_data, undefined);
    const paid = pay(subscribe(session), Date.now(), 31, { checkout_session_id: session.id });
    await deliver('payment.succeeded', paid);
    assert.equal((await access(user)).homePlusUntil.toISOString(), ends(paid));
    // A late event about the old trial changes nothing.
    await deliver('subscription.updated', subscription);
    assert.equal((await access(user)).proUntil.toISOString(), ends(paid));
    assert.equal((await billingStatus(user)).subscription.plan, 'homePlus');
  });

  await t.test('any other paid plan can start during the trial, at full price', async () => {
    for (const [plan, period, product_id, days] of [['homePlus', 'month', 'pdt_plus_m', 30], ['homePlus', 'year', 'pdt_plus_y', 365], ['home', 'year', 'pdt_home_y', 365]]) {
      const { user, subscription, until } = await trialist();
      assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'home', period: 'month', platform: 'web' })).status, 409);
      const { status, data } = await api(user, 'POST', '/dodo/change-plan', { plan, period, platform: 'web' });
      assert.equal(status, 200);
      assert.match(data.checkoutUrl, /checkout\.dodopayments\.com/);
      const pending = await orderOf(user);
      assert.equal((await billingStatus(user)).subscription.changing, true);
      assert.deepEqual((await access(user)).proUntil, until, 'the trial runs on until the payment');

      const from = Date.now() + 1000;
      const change = pay(subscription, from, days, { payment_id: pending.changePaymentId, created_at: new Date(from).toISOString() });
      Object.assign(subscription, { product_id, trial_period_days: 0, next_billing_date: ends(change) });
      await deliver('subscription.plan_changed', subscription);
      const now = await billingStatus(user);
      assert.deepEqual([now.subscription.plan, now.subscription.period, now.subscription.trialEndsAt, now.subscription.changing, now.subscription.renews], [plan, period, null, false, true]);
      const paymentWhere = { mode_providerPaymentId: { mode: 'dodo_live', providerPaymentId: change.payment_id } };
      const ledger = await prisma.billingPayment.findUniqueOrThrow({ where: paymentWhere });
      assert.deepEqual([ledger.plan, ledger.period, ledger.amount], [plan, period, change.total_amount], 'upgrade payment belongs to the purchased plan');
      await prisma.billingPayment.update({ where: paymentWhere, data: { plan: 'home', period: 'month' } });
      await deliver('subscription.updated', subscription);
      const repaired = await prisma.billingPayment.findUniqueOrThrow({ where: paymentWhere });
      assert.deepEqual([repaired.plan, repaired.period], [plan, period], 'resync repairs a payment saved by the older ledger');
      const got = await access(user);
      assert.equal(got.proUntil.toISOString(), ends(change));
      assert.equal(got.homePlusUntil?.toISOString() ?? null, plan === 'homePlus' ? ends(change) : null);

      change.refund_status = 'full';
      await deliver('refund.succeeded', change);
      const refundedPayment = await prisma.billingPayment.findUniqueOrThrow({ where: paymentWhere });
      assert.deepEqual([refundedPayment.plan, refundedPayment.period], [plan, period], 'a refund keeps the payment label of the purchased plan');
      assert.equal(subscription.cancel_at_next_billing_date, true);
      assert.deepEqual(await access(user), { proUntil: null, homePlusUntil: null }, 'a refund does not bring the trial back');
    }
  });

  await t.test('an unpaid choice can be replaced, but not one that was just paid', async () => {
    const { user, subscription } = await trialist();
    await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', period: 'year', platform: 'web' });
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'home', period: 'year', platform: 'web' })).status, 200);
    const before = await orderOf(user);
    assert.equal(before.changeProductId, 'pdt_home_y');
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 409, 'an open payment link has to run out first');
    subscription.linkPaid = true;
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', period: 'month', platform: 'web' })).status, 503);
    const after = await orderOf(user);
    assert.deepEqual([after.changeProductId, after.changePlan, after.changePeriod, after.changePaymentId], ['pdt_home_y', 'home', 'year', before.changePaymentId]);
    await prisma.proCheckout.update({ where: { id: after.id }, data: { changeExpiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 200);
  });

  await t.test('a paid subscription still keeps its billing interval', async () => {
    const { user } = await subscriber();
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', period: 'year', platform: 'web' })).status, 409);
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'home', period: 'year', platform: 'web' })).status, 409);
  });

  await t.test('a trial from before cards were needed does not block buying', async () => {
    const until = new Date(Date.now() + 20 * DAY);
    const old = { trialClaimedAt: new Date(), trialEndsAt: until, proUntil: until, manualPlanUntil: until };
    const user = await newUser(old);
    const status = await billingStatus(user);
    assert.deepEqual([status.blocked, status.trialUntil, status.trialOffer], [null, until.toISOString(), null]);
    assert.equal((await freeTrial(user)).status, 409);
    assert.equal((await checkout(user)).status, 201);
    const session = latestSession();
    const paid = pay(subscribe(session), Date.now(), 30, { checkout_session_id: session.id });
    await deliver('payment.succeeded', paid);
    assert.equal((await access(user)).proUntil.toISOString(), ends(paid));
    assert.equal((await billingStatus(user)).trialUntil, null);
    // Access that an admin gave on top of it still counts as complimentary.
    const longer = new Date(Date.now() + 90 * DAY);
    const given = await newUser({ ...old, proUntil: longer, manualPlanUntil: longer });
    assert.equal((await billingStatus(given)).blocked, 'complimentary');
    assert.equal((await checkout(given)).status, 409);
  });

  await t.test('trials are not counted as income', async () => {
    const { renewingWhere } = require('../dist/billing/environment.js');
    const count = (user) => prisma.proCheckout.count({ where: { userId: user.id, ...renewingWhere() } });
    assert.equal(await count((await trialist()).user), 0);
    assert.equal(await count((await subscriber()).user), 1);
  });

  await t.test('downgrade waits for the next paid period', async () => {
    const { user, subscription, payment } = await subscriber('homePlus');
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'home', platform: 'web' })).status, 200);
    assert.deepEqual((await access(user)).homePlusUntil, new Date(ends(payment)));
    subscription.product_id = 'pdt_home_m';
    await deliver('subscription.plan_changed', subscription);
    assert.equal((await api(user, 'GET', '/dodo')).data.subscription.plan, 'homePlus');
    const renewal = pay(subscription, start + 30 * DAY, 30);
    await deliver('payment.succeeded', renewal);
    assert.equal((await api(user, 'GET', '/dodo')).data.subscription.plan, 'home');
    assert.deepEqual((await access(user)).homePlusUntil, new Date(ends(payment)));
  });

  await t.test('a cancelled renewal must be explicitly resumed before a plan change', async () => {
    const { user, subscription } = await subscriber();
    await api(user, 'DELETE', '/dodo');
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', platform: 'web' })).status, 409);
    assert.equal((await api(user, 'POST', '/dodo/resume')).status, 200);
    assert.equal(subscription.cancel_at_next_billing_date, false);
    assert.equal((await api(user, 'POST', '/dodo/change-plan', { plan: 'homePlus', platform: 'web' })).status, 200);
  });

  await t.test('unsigned, altered and stale webhooks are rejected', async () => {
    const { user, subscription } = await subscriber();
    const before = await access(user);
    const renewal = pay(subscription, start + 30 * DAY, 30);
    const body = JSON.stringify({ type: 'payment.succeeded', data: renewal });
    assert.equal((await realFetch(`${base}/dodo/webhook`, { method: 'POST', body })).status, 401);
    assert.equal(await deliver('payment.succeeded', renewal, { at: Date.now() - 10 * 60_000 }), 401);
    assert.equal(await deliver('payment.succeeded', renewal, { key: `whsec_${randomBytes(24).toString('base64')}` }), 401);
    assert.deepEqual(await access(user), before);
  });

  await t.test('renewals extend access; repeats and late events change nothing', async () => {
    const { user, subscription, payment } = await subscriber();
    const renewal = pay(subscription, start + 30 * DAY, 30);
    const id = randomUUID();
    assert.equal(await deliver('subscription.renewed', { ...subscription, payment_id: renewal.payment_id }, { id }), 200);
    const calls = fake.calls.length;
    assert.equal(await deliver('subscription.renewed', { ...subscription, payment_id: renewal.payment_id }, { id }), 200);
    assert.equal(fake.calls.length, calls, 'a repeated delivery is skipped');
    assert.equal(await deliver('payment.succeeded', payment), 200);
    assert.equal(await deliver('subscription.active', subscription), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(renewal)));
  });

  await t.test('events at the same moment do not conflict', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const subscription = subscribe(session);
    const payment = pay(subscription, start, 30, { checkout_session_id: session.id });
    const results = await Promise.all([
      deliver('subscription.active', subscription), deliver('payment.succeeded', payment),
      deliver('subscription.renewed', { ...subscription, payment_id: payment.payment_id }), deliver('subscription.updated', subscription),
    ]);
    assert.deepEqual(results, [200, 200, 200, 200]);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
  });

  await t.test('a payment Dodo has not listed yet still counts', async () => {
    const { user, subscription } = await subscriber();
    const renewal = pay(subscription, start + 30 * DAY, 30, { unlisted: true });
    assert.equal(await deliver('payment.succeeded', renewal), 200);
    assert.equal(await deliver('subscription.updated', subscription), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(renewal)));
  });

  await t.test('payments without a paid period, or that failed, give nothing', async () => {
    for (const extra of [{ service_periods: [] }, { status: 'failed' }, { status: 'processing' }, { total_amount: 0 }]) {
      const user = await newUser();
      await checkout(user);
      const session = latestSession();
      const payment = pay(subscribe(session), start, 30, { checkout_session_id: session.id, ...extra });
      assert.equal(await deliver('payment.succeeded', payment), 200);
      assert.equal((await access(user)).proUntil, null);
    }
  });

  await t.test('another product, customer or checkout gives nothing', async () => {
    for (const change of [{ product_id: 'pdt_cheap' }, { customer: { customer_id: 'cus_other' } }, { metadata: { riyalog_checkout_id: randomUUID() } }, { quantity: 2 }]) {
      const user = await newUser();
      await checkout(user);
      const session = latestSession();
      const payment = pay(subscribe(session, change), start, 30, { checkout_session_id: session.id, metadata: session.body.metadata });
      assert.equal(await deliver('payment.succeeded', payment), 200);
      assert.equal((await access(user)).proUntil, null, JSON.stringify(change));
    }
    assert.equal(await deliver('subscription.active', { subscription_id: 'sub_unknown', metadata: {} }), 200);
  });

  await t.test('a declined card can be retried on the same checkout', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const failed = subscribe(session, { status: 'failed' });
    assert.equal(await deliver('subscription.failed', failed), 200);
    const payment = pay(subscribe(session), start, 30, { checkout_session_id: session.id });
    assert.equal(await deliver('payment.succeeded', payment), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
  });

  await t.test('a failed renewal keeps the paid period and is reported', async () => {
    const { user, subscription, payment } = await subscriber();
    subscription.status = 'on_hold';
    assert.equal(await deliver('subscription.on_hold', subscription), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
    const { data } = await api(user, 'GET', '/dodo');
    assert.equal(data.subscription.paymentFailed, true);
    assert.equal((await checkout(user)).status, 409);
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 200);
    assert.equal(subscription.status, 'cancelled');
  });

  await t.test('cancelling stops renewal and keeps access to the end', async () => {
    const { user, subscription, payment } = await subscriber();
    const { status, data } = await api(user, 'DELETE', '/dodo');
    assert.equal(status, 200);
    assert.equal(subscription.cancel_at_next_billing_date, true);
    assert.equal(subscription.status, 'active');
    assert.equal(data.subscription.renews, false);
    subscription.status = 'cancelled';
    assert.equal(await deliver('subscription.cancelled', subscription), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
    assert.equal((await checkout(user)).status, 409, 'covered until the period ends');
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 404);
  });

  await t.test('subscribing again works after the period has ended', async () => {
    const { user, subscription } = await subscriber();
    subscription.status = 'cancelled';
    await deliver('subscription.cancelled', subscription);
    const past = new Date(Date.now() - DAY);
    await prisma.proCheckout.updateMany({ where: { userId: user.id }, data: { paidUntil: past } });
    await prisma.user.update({ where: { id: user.id }, data: { proUntil: past } });
    assert.equal((await checkout(user, 'homePlus')).status, 201);
    assert.equal(latestSession().body.customer.customer_id, subscription.customer.customer_id, 'the same Dodo customer');
  });

  await t.test('a full refund removes the access it paid for, and only that', async () => {
    const { user, payment } = await subscriber();
    payment.refund_status = 'partial';
    await deliver('refund.succeeded', { payment_id: payment.payment_id });
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
    payment.refund_status = 'full';
    await deliver('refund.succeeded', { payment_id: payment.payment_id });
    assert.equal((await access(user)).proUntil, null);

    const other = await subscriber();
    const granted = new Date(Date.now() + 400 * DAY);
    await prisma.user.update({ where: { id: other.user.id }, data: { proUntil: granted } });
    other.payment.refund_status = 'full';
    await deliver('refund.succeeded', { payment_id: other.payment.payment_id });
    assert.deepEqual((await access(other.user)).proUntil, granted);
  });

  await t.test('existing coverage is kept and blocks a second purchase', async () => {
    const until = new Date(Date.now() + 90 * DAY);
    assert.equal((await checkout(await newUser({ proUntil: until }))).status, 409);
    assert.equal((await checkout(await newUser({ proUntil: until, manualPlanUntil: until }))).status, 409);
    for (const row of [{ status: 'ACTIVE', subscriptionId: run }, { status: 'PENDING' }, { status: 'STOPPED', paidUntil: until }]) {
      const user = await newUser();
      await prisma.proCheckout.create({ data: { userId: user.id, mode: 'live', ...row } });
      assert.equal((await checkout(user)).status, 409, JSON.stringify(row));
    }
  });

  await t.test('two taps start one checkout; choosing again replaces an unpaid one', async () => {
    const user = await newUser();
    const results = await Promise.all([checkout(user), checkout(user)]);
    assert.ok(results.some((r) => r.status === 201));
    assert.equal(await prisma.proCheckout.count({ where: { userId: user.id, status: 'PENDING' } }), 1);
    const first = latestSession();
    assert.equal((await checkout(user, 'homePlus')).status, 201);
    assert.equal(first.expired, true);
    Object.assign(latestSession(), { payment_id: 'pay_x', payment_status: 'processing' });
    assert.equal((await checkout(user)).status, 409, 'a payment in progress is not replaced');
  });

  await t.test('two paid checkouts keep one renewing subscription', async () => {
    const { user } = await subscriber();
    const order = await prisma.proCheckout.create({ data: { userId: user.id, mode: 'dodo_live', plan: 'home', period: 'month', productId: 'pdt_home_m', customerId: 'cus_dup', status: 'STOPPED' } });
    const second = subscribe({ body: { billing_currency: 'LKR', product_cart: [{ product_id: 'pdt_home_m' }], customer: { customer_id: 'cus_dup' }, metadata: { riyalog_checkout_id: order.id } } });
    const payment = pay(second, start, 45);
    assert.equal(await deliver('payment.succeeded', payment), 200);
    assert.equal(second.cancel_at_next_billing_date, true);
    assert.equal(await prisma.proCheckout.count({ where: { userId: user.id, status: 'ACTIVE' } }), 1);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
  });

  await t.test('returning from checkout works before any webhook', async () => {
    const user = await newUser();
    await checkout(user);
    const session = latestSession();
    const payment = pay(subscribe(session), start, 30, { checkout_session_id: session.id });
    Object.assign(session, { payment_id: payment.payment_id, payment_status: 'succeeded' });
    const { data } = await api(user, 'POST', '/dodo/sync');
    assert.equal(data.subscription.paidUntil, new Date(ends(payment)).toISOString());
  });

  await t.test('an outage asks Dodo to retry, and the retry succeeds', async () => {
    const { user, subscription } = await subscriber();
    const renewal = pay(subscription, start + 30 * DAY, 30);
    const id = randomUUID();
    fake.down = true;
    assert.equal(await deliver('payment.succeeded', renewal, { id }), 503);
    assert.equal((await api(user, 'DELETE', '/dodo')).status, 503);
    assert.equal((await checkout(await newUser())).status, 503);
    fake.down = false;
    assert.equal(await deliver('payment.succeeded', renewal, { id }), 200);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(renewal)));
  });

  await t.test('test-mode records never count as live coverage', async () => {
    const user = await newUser();
    await prisma.proCheckout.create({ data: { userId: user.id, mode: 'dodo_test', status: 'STOPPED', paidUntil: new Date(Date.now() + 900 * DAY), subscriptionId: `sub_test_${run}` } });
    assert.equal((await api(user, 'GET', '/dodo')).data.subscription, null);
    assert.equal((await checkout(user)).status, 201);
    const session = latestSession();
    const payment = pay(subscribe(session), start, 30, { checkout_session_id: session.id });
    await deliver('payment.succeeded', payment);
    assert.deepEqual((await access(user)).proUntil, new Date(ends(payment)));
  });

  await t.test('daily retention removes old checkout contact records', async () => {
    const { pruneCheckoutIntents } = require('../dist/billing/checkoutIntents.js');
    const user = await newUser();
    const old = await prisma.checkoutIntent.create({ data: {
      userId: user.id, mode: 'dodo_live', plan: 'home', period: 'month', currency: 'LKR',
      updatedAt: new Date(Date.now() - 181 * DAY),
    } });
    await pruneCheckoutIntents();
    assert.equal(await prisma.checkoutIntent.findUnique({ where: { id: old.id } }), null);
  });

  const admin = await newUser({ email: process.env.ADMIN_EMAILS });

  await t.test('a manual grant and a checkout at the same moment never both succeed', async () => {
    const { hold, waiting } = lockTools(prisma);
    const race = async (order) => {
      const user = await newUser();
      const sessions = fake.sessions.size;
      const expiresAt = new Date(Date.now() + DAY).toISOString();
      const requests = {
        grant: () => realFetch(`${base}/../admin/users/${user.id}/plan`, { method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${signToken({ userId: admin.id, tokenVersion: 0 })}` },
          body: JSON.stringify({ plan: 'home', billingPeriod: 'custom', expiresAt, limitOverride: null, reason: 'Race test', expectedUpdatedAt: user.updatedAt.toISOString() }) }).then((r) => r.status),
        checkout: () => checkout(user).then((r) => r.status),
      };
      const release = await hold((db) => db.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`);
      const results = {};
      for (const [i, name] of order.entries()) { results[name] = requests[name](); await waiting(i + 1); }
      await release();
      const [grant, buy] = [await results.grant, await results.checkout];
      const { manualPlanUntil } = await prisma.user.findUnique({ where: { id: user.id } });
      assert.deepEqual([!!manualPlanUntil, fake.sessions.size - sessions], [grant === 200, buy === 201 ? 1 : 0]);
      return [grant, buy];
    };
    assert.deepEqual(await race(['grant', 'checkout']), [200, 409]);
    assert.deepEqual(await race(['checkout', 'grant']), [409, 201]);
  });

  await t.test('admins see who left checkout, and where', async () => {
    const dropOffs = async (user = admin) => (await realFetch(`${base}/../admin/drop-offs`, { headers: { Authorization: `Bearer ${signToken({ userId: user.id, tokenVersion: 0 })}` } }));
    const choose = (user, body = { plan: 'home', period: 'year' }) => api(user, 'POST', '/dodo/interest', body);
    const [looked, left, declined, bought, busy] = await Promise.all([1, 2, 3, 4, 5].map(() => newUser()));

    assert.equal((await choose(null)).status, 401);
    assert.equal((await choose(looked, { plan: 'business', period: 'year' })).status, 400);
    for (const user of [looked, left, declined, bought, busy]) assert.equal((await choose(user)).status, 204);
    assert.equal((await api(looked, 'POST', '/dodo/checkout', { plan: 'home', period: 'year', platform: 'web' })).data.message, 'Enter a valid phone number');
    assert.equal((await api(looked, 'POST', '/dodo/checkout', { plan: 'home', period: 'year', platform: 'web', phone: '+123' })).status, 400);

    await checkout(left, 'homePlus');
    await choose(left);
    await checkout(declined);
    let session = latestSession();
    await deliver('payment.failed', pay(subscribe(session, { status: 'failed' }), start, 30, { status: 'failed' }));
    // A subscription may exist before any payment has been collected.
    await prisma.proCheckout.updateMany({ where: { userId: declined.id }, data: { subscriptionId: 'unpaid_' + declined.id } });
    await checkout(bought);
    session = latestSession();
    await deliver('payment.succeeded', pay(subscribe(session), start, 30));

    const ids = [looked, left, declined, bought].map((u) => u.id);
    assert.equal(await prisma.checkoutIntent.count({ where: { userId: { in: ids } } }), 4, 'one attempt per person');
    await prisma.$executeRaw`UPDATE "CheckoutIntent" SET "updatedAt" = now() AT TIME ZONE 'UTC' - interval '1 hour' WHERE "userId" = ANY(${ids})`;
    assert.equal((await dropOffs(looked)).status, 404);
    const data = await (await dropOffs()).json();
    const seen = Object.fromEntries(data.people.map((p) => [p.userId, p]));
    assert.equal(seen[looked.id].stoppedAt, 'contact');
    assert.deepEqual([seen[left.id].stoppedAt, seen[left.id].phone, seen[left.id].email], ['payment', '077 123 4567', left.email]);
    assert.equal(seen[declined.id].stoppedAt, 'failed');
    assert.equal(seen[bought.id], undefined);
    assert.equal(seen[busy.id], undefined, 'someone still paying is not listed');
    assert.ok(data.paid >= 1 && data.reachedPayment >= 3 && data.started >= 5);
  });

  await t.test('a Business price request is emailed to support', async () => {
    const user = await newUser();
    const send = (body, from = user) => api(from, 'POST', '/business-request', body);
    const body = { phone: '+94 77 123 4567', vehicles: 25, message: 'Delivery vans' };
    assert.equal((await send(body, null)).status, 401);
    assert.equal((await send({ ...body, phone: '12' })).data.message, 'Enter a valid phone number');
    assert.equal((await send({ ...body, vehicles: 0 })).data.message, 'Enter the number of vehicles');
    assert.equal(fake.mails.length, 0);
    assert.equal((await send(body)).status, 204);
    const [mail] = fake.mails;
    assert.deepEqual([mail.to, mail.reply_to], [['support@riyalog.com'], user.email]);
    assert.match(mail.text, /Phone: \+94 77 123 4567\nVehicles: 25\n\nDelivery vans/);
    fake.down = true;
    assert.equal((await send(body)).status, 503, 'a failed email is never reported as sent');
    fake.down = false;
  });

  await t.test('PayHere checkout refuses someone who has a Dodo subscription', async () => {
    const { user } = await subscriber();
    Object.assign(process.env, { PAYHERE_CHECKOUT_MODE: 'live', PAYHERE_LIVE_MERCHANT_ID: '1', PAYHERE_LIVE_MERCHANT_SECRET: 's', PAYHERE_LIVE_APP_ID: 'a', PAYHERE_LIVE_APP_SECRET: 'b' });
    const billing = { firstName: 'A', lastName: 'B', phone: '0771234567', address: 'Street 1', city: 'Colombo' };
    assert.equal((await api(user, 'POST', '/pro', billing)).status, 409);
    const fresh = await api(await newUser(), 'POST', '/pro', billing);
    assert.equal(fresh.status, 201);
    assert.equal(fresh.data.fields.amount, '590.00');
    assert.equal((await api(user, 'DELETE', '/pro')).status, 404);
  });

  assert.ok(errors.mock.callCount() > 0);
  for (const call of errors.mock.calls) assert.doesNotMatch(call.arguments.join(' '), /@example\.test|Bearer|whsec_/);
});
