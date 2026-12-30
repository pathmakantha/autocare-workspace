// Admin billing: ledger, webhook outcomes, retry, filters and permissions. No network: Dodo
// and PayHere are answered by the fakes below. Writes to a throwaway PostgreSQL database and
// runs only when BILLING_TEST_DATABASE_URL points to one on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { lockTools } from './helpers/locks.mjs';
const require = createRequire(import.meta.url);

const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('BILLING_TEST_DATABASE_URL must be a local throwaway database');
}
const run = randomBytes(4).toString('hex');
const webhookKey = `whsec_${randomBytes(24).toString('base64')}`;
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: randomBytes(48).toString('hex'),
  DATABASE_URL: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  DATABASE_URL_UNPOOLED: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  ADMIN_EMAILS: `owner-${run}@example.test,reader-${run}@example.test`, SUPER_ADMIN_EMAILS: `owner-${run}@example.test`,
  DODO_PAYMENTS_ENVIRONMENT: 'live_mode', DODO_PAYMENTS_API_KEY: 'secret-api-key', DODO_PAYMENTS_WEBHOOK_KEY: webhookKey,
  DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY: 'pdt_home_m',
  PAYHERE_LIVE_MERCHANT_ID: '1', PAYHERE_LIVE_MERCHANT_SECRET: 'ph-secret', PAYHERE_LIVE_APP_ID: 'a', PAYHERE_LIVE_APP_SECRET: 'ph-app-secret',
});
for (const name of ['VERCEL', 'VERCEL_ENV', 'VERCEL_PROJECT_PRODUCTION_URL']) delete process.env[name];

const DAY = 86_400_000;
const fake = { subscriptions: new Map(), payments: new Map(), payHere: new Map(), down: false, noDetails: false, onRead: null };
/** The list response has no fees, refunds or failure codes; the single-payment one does. */
const DETAIL_ONLY = ['tax', 'settlement_amount', 'settlement_currency', 'settlement_fee', 'refunds', 'error_code', 'disputes'];
function dodoApi(method, url, body) {
  if (fake.down) return [500, { message: 'someone@example.test' }];
  const [, resource, id] = url.pathname.split('/');
  if (resource === 'subscriptions') {
    const subscription = fake.subscriptions.get(id);
    if (!subscription) return [404, {}];
    if (method === 'PATCH') Object.assign(subscription, body);
    return [200, subscription];
  }
  if (resource === 'payments' && id) return !fake.noDetails && fake.payments.has(id) ? [200, fake.payments.get(id)] : [404, {}];
  if (resource === 'payments') {
    const items = [...fake.payments.values()].filter((p) => p.subscription_id === url.searchParams.get('subscription_id'))
      .map((p) => Object.fromEntries(Object.entries(p).filter(([key]) => !DETAIL_ONLY.includes(key))));
    return [200, { items: Number(url.searchParams.get('page_number')) ? [] : items }];
  }
  if (resource === 'payouts') return [200, { items: [{ payout_id: 'po_1', business_id: 'biz_private', status: 'success', currency: 'USD', amount: 5000, fee: 100, created_at: new Date().toISOString(), payment_method: 'bank' }] }];
  return [404, {}];
}
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input);
  if (fake.onRead && /payhere|dodopayments/.test(url.hostname)) {
    const action = fake.onRead;
    fake.onRead = null;
    await action();
  }
  if (url.hostname === 'www.payhere.lk') {
    if (fake.down) return new Response('{}', { status: 500 });
    if (url.pathname.endsWith('/token')) return Response.json({ access_token: 't', expires_in: 600 });
    const [, id, payments] = url.pathname.match(/subscription\/(\d+)(\/payments)?/);
    return Response.json({ status: 1, data: payments ? fake.payHere.get(id).payments : fake.payHere.get(id).subscription });
  }
  if (!url.hostname.endsWith('dodopayments.com')) return realFetch(input, init);
  const [status, json] = dodoApi(init.method, url, init.body && JSON.parse(init.body));
  return new Response(JSON.stringify(json), { status });
};

test('admin billing', { skip: databaseUrl ? false : 'BILLING_TEST_DATABASE_URL is not set' }, async (t) => {
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { cwd: new URL('../', import.meta.url), stdio: 'pipe', env: process.env });
  const prisma = require('../dist/prisma.js').default;
  const { signToken } = require('../dist/utils/jwt.js');
  const errors = t.mock.method(console, 'error', () => {});
  const server = require('../dist/app.js').createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => { server.close(); await prisma.$disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  let count = 0;
  const newUser = (data = {}) => prisma.user.create({ data: { name: `User ${run}`, email: `u${++count}-${run}@example.test`, ...data } });
  const owner = await newUser({ email: `owner-${run}@example.test` });
  const reader = await newUser({ email: `reader-${run}@example.test` });
  const call = async (user, method, path, body) => {
    const response = await realFetch(`${base}/admin${path}`, {
      method,
      headers: { 'X-Forwarded-For': `10.1.${++count >> 8}.${count & 255}`, 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${signToken({ userId: user.id, tokenVersion: 0 })}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    return { status: response.status, text, data: text ? JSON.parse(text) : null };
  };
  const get = async (path) => { const r = await call(owner, 'GET', path); assert.equal(r.status, 200, r.text); return r.data; };
  const deliver = async (type, data, id = `msg_${run}_${++count}`) => {
    const body = JSON.stringify({ type, data });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const mac = createHmac('sha256', Buffer.from(webhookKey.slice(6), 'base64')).update(`${id}.${timestamp}.${body}`).digest('base64');
    const response = await realFetch(`${base}/billing/dodo/webhook`, { method: 'POST', body, headers: { 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${mac}` } });
    return { status: response.status, id };
  };
  /** A paid Dodo subscription. The webhook is not delivered yet. */
  const purchase = async ({ user, plan = 'home', period = 'month', mode = 'dodo_live', currency = 'LKR', amount = 59000, ...extra } = {}) => {
    const buyer = user ?? await newUser();
    const n = `${run}_${++count}`;
    const order = await prisma.proCheckout.create({ data: { userId: buyer.id, mode, plan, period, currency, productId: 'pdt', customerId: `cus_${n}` } });
    const customer = { customer_id: `cus_${n}` };
    const metadata = { riyalog_checkout_id: order.id };
    const next = new Date(Date.now() + 30 * DAY).toISOString();
    const subscription = {
      subscription_id: `sub_${n}`, product_id: 'pdt', quantity: 1, currency, status: 'active', cancel_at_next_billing_date: false,
      next_billing_date: next, recurring_pre_tax_amount: amount, customer, metadata,
    };
    const payment = {
      payment_id: `pay_${n}`, status: 'succeeded', subscription_id: `sub_${n}`, total_amount: amount, currency, created_at: new Date().toISOString(), refund_status: null, customer, metadata,
      service_periods: [{ subscription_id: `sub_${n}`, ends_at: next }],
      tax: 0, settlement_amount: 180, settlement_currency: 'USD', settlement_fee: 55, refunds: [], disputes: [], error_code: null, card_last_four: '4242', ...extra,
    };
    fake.subscriptions.set(subscription.subscription_id, subscription);
    fake.payments.set(payment.payment_id, payment);
    return { user: buyer, order, subscription, payment, next };
  };
  const ledger = (payment) => prisma.billingPayment.findUnique({ where: { mode_providerPaymentId: { mode: 'dodo_live', providerPaymentId: payment.payment_id } } });
  const event = (id, mode = 'dodo_live') => prisma.billingEvent.findUnique({ where: { mode_id: { mode, id } } });
  const why = { reason: 'Test reason' };
  const { hold, waiting } = lockTools(prisma);
  const planChange = async (user, plan = 'home', days = 1) => ({
    plan, billingPeriod: plan === 'free' ? null : 'custom', expiresAt: plan === 'free' ? null : new Date(Date.now() + days * DAY).toISOString(), limitOverride: null, reason: 'Test reason',
    expectedUpdatedAt: (await prisma.user.findUnique({ where: { id: user.id } })).updatedAt.toISOString(),
  });
  const grant = async (user, ...choice) => call(owner, 'PATCH', `/users/${user.id}/plan`, await planChange(user, ...choice));
  const accessOf = ({ id }) => prisma.user.findUnique({ where: { id }, select: { proUntil: true, homePlusUntil: true, manualPlanUntil: true } });

  await t.test('every endpoint refuses visitors, normal users and, for changes, read-only admins', async () => {
    const user = await newUser();
    const reads = ['/stats', '/users', '/billing/summary', '/billing/subscriptions', '/billing/payments', '/billing/payouts', '/billing/health', '/billing/events', '/audit'];
    const writes = ['/billing/subscriptions/x/sync', '/billing/events/dodo_live/x/retry', '/billing/events/dodo_live/x/review'];
    for (const [method, paths] of [['GET', reads], ['POST', writes]]) for (const path of paths) {
      assert.equal((await call(null, method, path, method === 'POST' ? why : undefined)).status, 401, path);
      assert.equal((await call(user, method, path, method === 'POST' ? why : undefined)).status, 404, path);
      assert.equal((await call(reader, method, path, method === 'POST' ? why : undefined)).status, method === 'GET' ? 200 : 403, path);
    }
  });

  await t.test('a paid webhook fills the ledger and the subscription, without card details', async () => {
    const { user, order, subscription, payment, next } = await purchase();
    const { status, id } = await deliver('payment.succeeded', payment);
    assert.equal(status, 200);
    const row = await ledger(payment);
    assert.deepEqual([row.amount, row.currency, row.status, row.feeAmount, row.settlementCurrency, row.netAmount, row.userId, row.checkoutId, row.refundStatus],
      [59000, 'LKR', 'succeeded', 55, 'USD', null, user.id, order.id, 'none']);
    const saved = await event(id);
    assert.deepEqual([saved.status, saved.attempts, saved.issue, saved.paymentId], ['PROCESSED', 1, null, payment.payment_id]);
    const { items } = await get(`/billing/subscriptions?search=${user.email}`);
    assert.equal(items.length, 1);
    assert.deepEqual([items[0].state, items[0].provider, items[0].test, items[0].renews, items[0].nextBillingAt, items[0].paidUntil, items[0].subscriptionId],
      ['active', 'dodo', false, true, next, next, subscription.subscription_id]);
    const { text } = await call(owner, 'GET', `/billing/payments?search=${payment.payment_id}`);
    assert.doesNotMatch(text, /4242|card|cus_/);
  });

  await t.test('repeated deliveries are handled once and add no second payment', async () => {
    const { payment } = await purchase();
    const { id } = await deliver('payment.succeeded', payment);
    assert.equal((await deliver('payment.succeeded', payment, id)).status, 200);
    assert.equal((await deliver('payment.succeeded', payment)).status, 200);
    assert.equal((await event(id)).attempts, 1);
    assert.equal(await prisma.billingPayment.count({ where: { providerPaymentId: payment.payment_id } }), 1);
  });

  await t.test('an outage is recorded, Dodo can deliver again, and an admin can retry', async () => {
    const first = await purchase();
    const second = await purchase();
    fake.down = true;
    const a = await deliver('payment.succeeded', first.payment);
    const b = await deliver('payment.succeeded', second.payment);
    assert.deepEqual([a.status, b.status], [503, 503]);
    const failed = await event(b.id);
    assert.deepEqual([failed.status, failed.errorCode, failed.processedAt], ['FAILED', 'provider_500', null]);
    const retry = (user = owner) => call(user, 'POST', `/billing/events/dodo_live/${b.id}/retry`, why);
    const again = await retry();
    assert.deepEqual([again.status, again.data.code], [502, 'provider_500']);
    assert.ok((await get(`/billing/events?search=${b.id}`)).items[0].canRetry);
    fake.down = false;
    assert.equal((await deliver('payment.succeeded', first.payment, a.id)).status, 200, 'a failed event is not mistaken for a repeat');
    assert.equal((await event(a.id)).attempts, 2);
    assert.equal((await retry()).status, 200);
    assert.equal((await event(b.id)).status, 'PROCESSED');
    assert.equal((await prisma.user.findUnique({ where: { id: second.user.id } })).proUntil.toISOString(), second.next);
    assert.equal((await retry()).status, 409);
    const log = await prisma.adminAuditLog.findMany({ where: { targetId: `event:${b.id}` } });
    assert.equal(log.length, 2);
    assert.deepEqual([log[0].actorEmail, log[0].reason], [owner.email, 'Test reason']);
  });

  await t.test('retry needs a reason and never crosses between test and live', async () => {
    const id = `msg_test_${run}`;
    await prisma.billingEvent.create({ data: { mode: 'dodo_test', id, type: 'payment.succeeded', status: 'FAILED', paymentId: 'pay_x' } });
    assert.equal((await call(owner, 'POST', `/billing/events/dodo_test/${id}/retry`, {})).status, 400);
    assert.equal((await call(owner, 'POST', `/billing/events/dodo_test/${id}/retry`, why)).data.code, 'provider_not_configured');
    assert.equal((await get(`/billing/events?search=${id}`)).total, 0);
    assert.equal((await get(`/billing/events?environment=test&search=${id}`)).total, 1);
    const { order } = await purchase({ mode: 'dodo_test' });
    assert.equal((await call(owner, 'POST', `/billing/subscriptions/${order.id}/sync`, why)).status, 409);
  });

  await t.test('a mismatched subscription is flagged until an admin reviews it', async () => {
    const { user, subscription, payment } = await purchase();
    subscription.product_id = 'pdt_other';
    const { id } = await deliver('payment.succeeded', payment);
    assert.equal((await event(id)).issue, 'subscription_mismatch');
    assert.equal((await prisma.user.findUnique({ where: { id: user.id } })).proUntil, null);
    assert.equal((await get(`/billing/events?search=${id}`)).total, 1);
    assert.equal((await call(owner, 'POST', `/billing/events/dodo_live/${id}/review`, why)).status, 200);
    assert.equal((await get(`/billing/events?search=${id}`)).total, 0);
    assert.equal((await get(`/billing/events?status=all&search=${id}`)).total, 1);
    assert.equal((await call(owner, 'POST', `/billing/events/dodo_live/${id}/review`, why)).status, 404);
  });

  await t.test('events about other products are ignored and stay out of the ledger', async () => {
    const { payment, subscription, order } = await purchase();
    await prisma.proCheckout.delete({ where: { id: order.id } });
    const { id, status } = await deliver('subscription.active', subscription);
    assert.deepEqual([status, (await event(id)).status], [200, 'IGNORED']);
    assert.equal(await ledger(payment), null);
  });

  await t.test('failed, refunded and disputed payments are shown as the provider reports them', async () => {
    const { user, subscription, payment } = await purchase();
    await deliver('payment.succeeded', payment);
    const declined = { ...payment, payment_id: `pay_declined_${run}`, status: 'failed', error_code: 'insufficient_funds', settlement_fee: null, service_periods: [] };
    fake.payments.set(declined.payment_id, declined);
    subscription.status = 'on_hold';
    await deliver('subscription.on_hold', subscription);
    assert.deepEqual([(await ledger(declined)).status, (await ledger(declined)).failureCode], ['failed', 'insufficient_funds']);
    assert.equal((await get(`/billing/subscriptions?state=past_due&search=${user.email}`)).total, 1);
    assert.equal((await get(`/users?subscription=past_due&search=${user.email}`)).total, 1);
    assert.equal((await get(`/billing/payments?status=failed&search=${user.email}`)).total, 1);

    Object.assign(payment, { refund_status: 'partial', refunds: [{ status: 'succeeded', amount: 10000, created_at: new Date().toISOString() }, { status: 'failed', amount: 5, created_at: new Date().toISOString() }] });
    await deliver('refund.succeeded', { payment_id: payment.payment_id });
    assert.deepEqual([(await ledger(payment)).refundStatus, (await ledger(payment)).refundedAmount], ['partial', 10000]);
    payment.disputes = [{ dispute_status: 'dispute_opened' }];
    await deliver('dispute.opened', { payment_id: payment.payment_id });
    assert.equal((await get(`/billing/payments?status=disputed&search=${user.email}`)).total, 1);
    const kinds = (await get('/billing/health')).issues.filter((i) => i.user?.id === user.id).map((i) => i.kind).sort();
    assert.deepEqual(kinds, ['open_dispute', 'renewal_unpaid']);
  });

  await t.test('missing details never hold up access and are filled in by a later sync', async () => {
    const { user, order, payment, subscription } = await purchase();
    fake.noDetails = true;
    assert.equal((await deliver('subscription.active', subscription)).status, 200);
    assert.ok((await prisma.user.findUnique({ where: { id: user.id } })).proUntil);
    assert.equal((await ledger(payment)).feeAmount, null);
    fake.noDetails = false;
    const { status, data } = await call(owner, 'POST', `/billing/subscriptions/${order.id}/sync`, why);
    assert.deepEqual([status, data.outcome, data.subscription.state], [200, 'synced', 'active']);
    assert.equal((await ledger(payment)).feeAmount, 55);
    fake.noDetails = true;
    await deliver('subscription.updated', subscription);
    fake.noDetails = false;
    assert.equal((await ledger(payment)).feeAmount, 55, 'a shorter response does not erase a known fee');
  });

  await t.test('scheduled cancellation keeps coverage and clears the next charge', async () => {
    const { user, subscription, payment, next } = await purchase();
    await deliver('payment.succeeded', payment);
    subscription.cancel_at_next_billing_date = true;
    await deliver('subscription.updated', subscription);
    const [row] = (await get(`/billing/subscriptions?state=cancelling&search=${user.email}`)).items;
    assert.deepEqual([row.cancelAtPeriodEnd, row.renews, row.nextBillingAt, row.paidUntil], [true, false, null, next]);
    assert.equal((await prisma.user.findUnique({ where: { id: user.id } })).proUntil.toISOString(), next);
  });

  await t.test('a paid account cannot be given a conflicting manual plan', async () => {
    const { user, payment } = await purchase();
    await deliver('payment.succeeded', payment);
    const current = await prisma.user.findUnique({ where: { id: user.id } });
    const { status, data } = await call(owner, 'PATCH', `/users/${user.id}/plan`, {
      plan: 'homePlus', billingPeriod: 'monthly', expiresAt: new Date(Date.now() + DAY).toISOString(), limitOverride: null, reason: 'x y z', expectedUpdatedAt: current.updatedAt.toISOString(),
    });
    assert.deepEqual([status, data.code], [409, 'billing_active']);
  });

  await t.test('older paid time without a checkout record is never overwritten or shortened', async () => {
    const until = new Date(Date.now() + 60 * DAY);
    const earlier = new Date(Date.now() + 10 * DAY);
    for (const [name, data] of Object.entries({
      home: { proUntil: until }, 'Home Plus': { proUntil: until, homePlusUntil: until }, 'longer than a grant': { proUntil: until, manualPlanUntil: earlier },
      'expired grant': { proUntil: until, manualPlanUntil: new Date(Date.now() - DAY) },
    })) {
      const user = await newUser(data);
      const before = await accessOf(user);
      for (const [plan, days] of [['home', 1], ['homePlus', 1], ['home', 90], ['free']]) {
        const { status, data: answer } = await grant(user, plan, days);
        assert.deepEqual([status, answer.code], [409, 'unrecorded_access'], `${name}, ${plan}`);
      }
      assert.deepEqual(await accessOf(user), before);
      assert.equal(await prisma.adminAuditLog.count({ where: { targetId: user.id } }), 0);
      const { user: shown } = await get(`/users/${user.id}`);
      assert.deepEqual([shown.billingProtected, shown.unrecordedAccess], [true, true]);
    }
    const lapsed = await newUser({ proUntil: new Date(Date.now() - DAY) });
    assert.equal((await grant(lapsed)).status, 200);
    assert.equal((await grant(lapsed, 'homePlus', 5)).status, 200, 'a grant can be changed');
    assert.equal((await grant(lapsed, 'free')).status, 200, 'and taken back');
  });

  await t.test('a checkout or payment that commits while a grant waits wins', async () => {
    const until = new Date(Date.now() + 30 * DAY);
    const lock = (db, id) => db.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
    // Raw SQL leaves updatedAt alone, so the 409 comes from the coverage check and not from "stale".
    const cases = {
      'checkout started': [(db, id) => db.proCheckout.create({ data: { userId: id, mode: 'dodo_live' } }), 'billing_active'],
      'payment recorded': [(db, id) => db.proCheckout.create({ data: { userId: id, mode: 'live', status: 'STOPPED', paidUntil: until } }), 'billing_active'],
      'access extended': [(db, id) => db.$executeRaw`UPDATE "User" SET "proUntil" = ${until} WHERE id = ${id}`, 'unrecorded_access'],
    };
    for (const [name, [work, code]] of Object.entries(cases)) {
      const user = await newUser();
      const release = await hold(async (db) => { await lock(db, user.id); await work(db, user.id); });
      const pending = grant(user);
      await waiting(1);
      await release();
      const { status, data } = await pending;
      assert.deepEqual([status, data.code], [409, code], name);
      assert.equal((await accessOf(user)).manualPlanUntil, null, name);
    }
  });

  await t.test('provider checks and retries do not commit once the admin lost access', async () => {
    const failed = async (send) => {
      fake.down = true;
      await send();
      fake.down = false;
      return prisma.billingEvent.findFirst({ orderBy: { receivedAt: 'desc' } });
    };
    const cases = {
      'Dodo sync': async () => {
        const p = await purchase();
        await prisma.proCheckout.update({ where: { id: p.order.id }, data: { subscriptionId: p.subscription.subscription_id } });
        return { ...p, path: `/billing/subscriptions/${p.order.id}/sync` };
      },
      'Dodo retry': async () => {
        const p = await purchase();
        const eventRow = await failed(() => deliver('payment.succeeded', p.payment));
        return { ...p, eventRow, path: `/billing/events/dodo_live/${eventRow.id}/retry` };
      },
      'PayHere sync': async () => {
        const user = await newUser();
        const subscriptionId = `77${Date.now()}`;
        const order = await prisma.proCheckout.create({ data: { userId: user.id, mode: 'live', subscriptionId } });
        const date = new Date(Date.now() - DAY + 330 * 60_000).toISOString().slice(0, 19).replace('T', ' ');
        fake.payHere.set(subscriptionId, {
          subscription: { order_id: order.id, amount: 590, currency: 'LKR', status: 'ACTIVE', recurring: 'Charged every month' },
          payments: [{ payment_id: Number(subscriptionId), order_id: order.id, date, status: 'RECEIVED', currency: 'LKR', amount: 590 }],
        });
        return { user, order, path: `/billing/subscriptions/${order.id}/sync` };
      },
      'closing an unpaid checkout': async () => {
        const p = await purchase();
        await prisma.proCheckout.update({ where: { id: p.order.id }, data: { checkoutSessionId: `gone_${run}` } }); // Dodo answers 404.
        return { ...p, path: `/billing/subscriptions/${p.order.id}/sync`, closes: true };
      },
    };
    for (const [name, make] of Object.entries(cases)) {
      const { user, order, eventRow, path, closes } = await make();
      const { tokenVersion } = await prisma.user.findUnique({ where: { id: owner.id } });
      const state = async () => [await accessOf(user), await prisma.proCheckout.findUnique({ where: { id: order.id } }), await prisma.billingPayment.count()];
      const before = await state();
      // The admin loses access while the provider is answering: after every check in front of the change.
      fake.onRead = () => prisma.user.update({ where: { id: owner.id }, data: { tokenVersion: { increment: 1 } } });
      assert.equal((await call(owner, 'POST', path, why)).status, 401, name);
      assert.equal(fake.onRead, null, 'the provider was asked');
      assert.deepEqual(await state(), before, name);
      if (eventRow) assert.equal((await event(eventRow.id)).status, 'RECEIVED', 'still open for another admin');
      await prisma.user.update({ where: { id: owner.id }, data: { tokenVersion } });
      assert.equal((await call(owner, 'POST', path, why)).status, 200, name);
      if (closes) assert.equal((await prisma.proCheckout.findUnique({ where: { id: order.id } })).status, 'STOPPED');
      else assert.ok((await accessOf(user)).proUntil, name);
    }
  });

  await t.test('manual plan changes keep vehicles and record who made them', async () => {
    const user = await newUser();
    for (const name of ['A', 'B']) await prisma.vehicle.create({ data: { userId: user.id, name, registrationNumber: name, vehicleType: 'CAR', brand: 'b', model: 'm', year: 2020 } });
    const change = async (plan) => {
      const { updatedAt } = await prisma.user.findUnique({ where: { id: user.id } });
      const paid = plan !== 'free';
      return call(owner, 'PATCH', `/users/${user.id}/plan`, { plan, billingPeriod: paid ? 'monthly' : null, expiresAt: paid ? new Date(Date.now() + 30 * DAY).toISOString() : null, limitOverride: null, reason: `Set ${plan}`, expectedUpdatedAt: updatedAt.toISOString() });
    };
    assert.equal((await change('home')).status, 200);
    assert.equal((await get(`/users?subscription=complimentary&search=${user.email}`)).total, 1);
    assert.equal((await change('free')).status, 200);
    assert.equal(await prisma.vehicle.count({ where: { userId: user.id } }), 2);
    const { items } = await get('/audit');
    assert.deepEqual([items[0].reason, items[0].actorEmail, items[0].target.id, items[0].before.plan, items[0].after.plan], ['Set free', owner.email, user.id, 'home', 'free']);
  });

  await t.test('contradictions between paid coverage and access are reported', async () => {
    const until = new Date(Date.now() + 20 * DAY);
    const { user } = await purchase();
    await prisma.proCheckout.updateMany({ where: { userId: user.id }, data: { status: 'ACTIVE', subscriptionId: `s1_${run}`, paidUntil: until } });
    await prisma.proCheckout.create({ data: { userId: user.id, mode: 'live', status: 'ACTIVE', subscriptionId: `s2_${run}`, paidUntil: new Date(Date.now() - 3 * DAY) } });
    const unexplained = await newUser({ proUntil: until });
    const granted = await newUser({ proUntil: until, manualPlanUntil: until });
    const { issues } = await get('/billing/health');
    const kinds = (id) => issues.filter((i) => i.user?.id === id).map((i) => i.kind).sort();
    assert.deepEqual(kinds(user.id), ['access_missing', 'renewal_missing', 'several_active', 'several_active']);
    assert.deepEqual(kinds(unexplained.id), ['access_unexplained']);
    assert.deepEqual(kinds(granted.id), []);
    await prisma.proCheckout.deleteMany({ where: { userId: user.id } });
  });

  await t.test('PayHere renewals at the former price reach the ledger with stated fee and net', async () => {
    const user = await newUser();
    const order = await prisma.proCheckout.create({ data: { userId: user.id, mode: 'live' } });
    const subscriptionId = `42${Date.now()}`;
    const paidAt = new Date(Date.now() - DAY + 330 * 60_000).toISOString().slice(0, 19).replace('T', ' ');
    const paymentId = `${Date.now()}`;
    fake.payHere.set(subscriptionId, {
      subscription: { order_id: order.id, amount: 990, currency: 'LKR', status: 'ACTIVE', recurring: 'Charged every month' },
      payments: [{ payment_id: Number(paymentId), order_id: order.id, date: paidAt, status: 'RECEIVED', currency: 'LKR', amount: 990, customer: { phone: '0771234567' }, amount_detail: { currency: 'LKR', gross: 990, fee: 36.6, net: 953.4 } }],
    });
    const md5 = (v) => createHash('md5').update(v).digest('hex').toUpperCase();
    const notify = () => realFetch(`${base}/billing/payhere/live/notify`, { method: 'POST', body: new URLSearchParams({
      merchant_id: '1', order_id: order.id, subscription_id: subscriptionId, payment_id: paymentId, payhere_amount: '990.00', payhere_currency: 'LKR', status_code: '2',
      md5sig: md5(`1${order.id}990.00LKR2${md5('ph-secret')}`),
    }) });
    const id = `${order.id}:${paymentId}:2`;
    fake.down = true;
    assert.equal((await notify()).status, 503);
    assert.equal((await event(id, 'live')).status, 'FAILED');
    fake.down = false;
    assert.equal((await call(owner, 'POST', `/billing/events/live/${encodeURIComponent(id)}/retry`, why)).status, 200);
    assert.equal((await notify()).status, 204);
    const [payment] = (await get(`/billing/payments?search=${user.email}`)).items;
    assert.deepEqual([payment.provider, payment.amount, payment.feeAmount, payment.netAmount, payment.providerPaymentId], ['payhere', 99000, 3660, 95340, paymentId]);
    const [row] = (await get(`/billing/subscriptions?provider=payhere&search=${user.email}`)).items;
    assert.deepEqual([row.state, row.recurringAmount, row.nextBillingAt], ['active', 99000, null]);
  });

  await t.test('summary keeps currencies, test records and fees apart', async () => {
    const before = await get('/billing/summary');
    const lkr = await purchase({ plan: 'homePlus', period: 'year', amount: 1290000 });
    const usd = await purchase({ currency: 'USD', amount: 299 });
    const other = await purchase({ mode: 'dodo_test' });
    await deliver('payment.succeeded', lkr.payment);
    await deliver('payment.succeeded', usd.payment);
    await deliver('payment.succeeded', other.payment);
    const after = await get('/billing/summary');
    const diff = (pick) => pick(after) - (pick(before) || 0);
    const by = (list, currency) => (s) => s[list].find((r) => r.currency === currency);
    assert.equal(diff((s) => by('revenue', 'LKR')(s)?.gross ?? 0), 1290000);
    assert.equal(diff((s) => by('revenue', 'USD')(s)?.gross ?? 0), 299);
    assert.equal(diff((s) => by('monthlyRecurring', 'LKR')(s)?.amount ?? 0), 107500);
    assert.equal(diff((s) => by('fees', 'USD')(s)?.amount ?? 0), 110);
    assert.equal(diff((s) => s.subscriptions.renewing), 2);
    assert.equal(diff((s) => s.users.homePlus), 1);
    assert.equal(after.revenue[0].months.length, 12);
    assert.equal(by('revenue', 'USD')(after).months.at(-1).gross, by('revenue', 'USD')(after).gross);
  });

  await t.test('only subscriptions that will really renew are counted and estimated', async () => {
    const paid = new Date(Date.now() + 20 * DAY);
    const add = async (data) => prisma.proCheckout.create({ data: {
      userId: (await newUser()).id, mode: 'dodo_live', status: 'ACTIVE', providerStatus: 'active', subscriptionId: `est_${run}_${++count}`, paidUntil: paid, currency: 'LKR', recurringAmount: 59000, ...data,
    } });
    const read = async () => {
      const [summary, stats] = [await get('/billing/summary'), await get('/stats')];
      const of = (currency) => summary.monthlyRecurring.find((r) => r.currency === currency)?.amount ?? 0;
      return { renewing: summary.subscriptions.renewing, LKR: of('LKR'), USD: of('USD'), paying: stats.pro.paying, app: stats.pro.monthlyRevenue, appUsd: stats.pro.monthlyRevenueUsd, revenue: JSON.stringify(summary.revenue) };
    };
    const before = await read();
    for (const data of [
      { providerStatus: 'paused' }, { providerStatus: 'past_due' }, { providerStatus: 'on_hold' }, { providerStatus: 'something_new' }, { cancelAtPeriodEnd: true },
      { status: 'STOPPED' }, { status: 'PENDING', paidUntil: null, providerStatus: null }, { paidUntil: null }, { paidUntil: new Date(Date.now() - 2 * DAY) },
    ]) {
      await add(data);
      assert.deepEqual(await read(), before, JSON.stringify(data));
    }
    await add({ mode: 'dodo_test' });
    assert.deepEqual(await read(), before, 'test records');

    await add({});
    await add({ period: 'year', plan: 'homePlus', recurringAmount: 1290000 });
    await add({ mode: 'live', providerStatus: null, recurringAmount: 99000 }); // An older PayHere subscription.
    await add({ currency: 'USD', recurringAmount: 299 });
    await add({ currency: 'USD', period: 'year', recurringAmount: 5990, plan: 'homePlus' });
    await add({ currency: 'USD', recurringAmount: null }); // Not read back yet: the list price.
    const after = await read();
    const diff = Object.fromEntries(['renewing', 'LKR', 'USD', 'paying', 'app'].map((key) => [key, after[key] - before[key]]));
    assert.ok(Math.abs(diff.LKR - (59000 + 107500 + 99000)) <= 1 && Math.abs(diff.USD - (299 + 499 + 299)) <= 1, JSON.stringify(diff));
    assert.deepEqual([diff.renewing, diff.paying], [6, 6]);
    assert.ok(Math.abs(diff.app - (590 + 1075 + 990)) <= 1);
    assert.ok(Math.abs(after.appUsd - before.appUsd - 10.97) < 0.02);
    assert.equal(after.revenue, before.revenue, 'an estimate never becomes verified revenue');
  });

  await t.test('payment filters: status, day in Sri Lanka time, paging and bad input', async () => {
    const user = await newUser();
    const row = (n, paidAt) => ({ mode: 'dodo_live', providerPaymentId: `pay_page_${run}_${n}`, userId: user.id, plan: 'home', period: 'month', status: 'succeeded', currency: 'LKR', amount: 100, paidAt });
    // 19:00 UTC on 1 March is already 2 March in Sri Lanka.
    await prisma.billingPayment.createMany({ data: [row(0, new Date('2026-03-01T19:00:00Z')), ...Array.from({ length: 22 }, (_, i) => row(i + 1, new Date('2026-03-05T06:00:00Z')))] });
    const q = `/billing/payments?search=${user.email}`;
    assert.equal((await get(`${q}&from=2026-03-02&to=2026-03-02`)).total, 1);
    assert.equal((await get(`${q}&from=2026-03-01&to=2026-03-01`)).total, 0);
    const second = await get(`${q}&page=2`);
    assert.deepEqual([second.total, second.items.length], [23, 3]);
    for (const bad of ['status=x', 'page=0', 'from=yesterday', 'environment=prod', 'to=2026-13-45']) assert.equal((await call(owner, 'GET', `/billing/payments?${bad}`)).status, 400, bad);
  });

  await t.test('health and payouts say what is set up without revealing any value', async () => {
    const health = await call(owner, 'GET', '/billing/health');
    assert.deepEqual([health.data.dodo.connected, health.data.dodo.products, health.data.payhere.connected], [true, 1, true]);
    assert.equal((await get('/billing/health?environment=test')).dodo.connected, false);
    const payouts = await call(owner, 'GET', '/billing/payouts');
    assert.deepEqual([payouts.data.available, payouts.data.items[0].amount], [true, 5000]);
    fake.down = true;
    assert.deepEqual((await get('/billing/payouts')), { available: false, reason: 'provider_500' });
    fake.down = false;
    assert.doesNotMatch(health.text + payouts.text, /secret|whsec_|biz_private/);
  });

  await t.test('a late concurrent delivery cannot reopen a completed event', async () => {
    const { beginEvent, finishEvent, failEvent } = require('../dist/billing/events.js');
    const event = { mode: 'dodo_live', id: randomUUID(), type: 'payment.succeeded' };
    await beginEvent(event);
    await finishEvent(event, 'synced');
    await beginEvent(event);
    await failEvent(event, new Error('late failure'));
    const stored = await prisma.billingEvent.findUnique({ where: { mode_id: { mode: event.mode, id: event.id } } });
    assert.equal(stored.status, 'PROCESSED');
    assert.equal(stored.attempts, 1);
  });

  await t.test('the ledger survives account deletion without personal data', async () => {
    const { user, payment } = await purchase();
    await deliver('payment.succeeded', payment);
    await prisma.user.delete({ where: { id: user.id } });
    assert.equal((await ledger(payment)).userId, null);
    assert.equal((await get(`/billing/payments?search=${payment.payment_id}`)).items[0].user, null);
  });

  for (const entry of errors.mock.calls) assert.doesNotMatch(entry.arguments.join(' '), /@example\.test|Bearer|whsec_/);
});
