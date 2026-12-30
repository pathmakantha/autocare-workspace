import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('BILLING_TEST_DATABASE_URL must be a local disposable database');
}

// The API reads the admin lists once, when it is first loaded, so both tests share them.
const run = randomBytes(4).toString('hex');
const mail = (name) => `${name}-${run}@example.test`;
process.env.ADMIN_EMAILS = [mail('trial-admin'), mail('owner'), mail('reader')].join();
process.env.SUPER_ADMIN_EMAILS = [mail('trial-admin'), mail('owner')].join();
Object.assign(process.env, {
  DATABASE_URL: databaseUrl, DATABASE_URL_UNPOOLED: databaseUrl, JWT_SECRET: randomBytes(48).toString('hex'), NODE_ENV: 'test',
  DODO_PAYMENTS_ENVIRONMENT: 'test_mode', DODO_PAYMENTS_API_KEY: 'key', DODO_PAYMENTS_WEBHOOK_KEY: 'whsec_a2V5',
  DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY: 'pdt_home_m',
});

test('trial eligibility and admin permissions over HTTP', { skip: !databaseUrl }, async () => {
  const prisma = require('../dist/prisma').default;
  const { signToken } = require('../dist/utils/jwt');
  const server = require('../dist/app').createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const ids = [];
  const account = async (name, data = {}) => {
    const user = await prisma.user.create({ data: { name, email: mail(name), ...data } });
    ids.push(user.id);
    return { id: user.id, token: signToken({ userId: user.id, tokenVersion: 0 }) };
  };
  const call = async (path, token, method = 'GET', body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body) });
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  const day = 86_400_000;
  const settings = { onboardingEnabled: true, checklistEnabled: true, trialEnabled: true, trialDays: 7, reason: 'Route test' };
  try {
    assert.equal((await call('/billing/experience')).status, 401);
    // Trials start at checkout, with a card.
    assert.equal((await call('/billing/trial', (await account('direct')).token, 'POST')).status, 404);

    const checkout = (status, extra = {}) => ({ proCheckouts: { create: { mode: 'dodo_test', status, ...extra } } });
    for (const [name, data, eligible] of [
      ['new', {}, true],
      ['lapsed', { proUntil: new Date(Date.now() - day) }, true],
      ['abandoned', checkout('PENDING', { createdAt: new Date(Date.now() - 2 * 3_600_000) }), true],
      ['paid', { proUntil: new Date(Date.now() + day) }, false],
      ['subscribed', checkout('ACTIVE'), false],
      ['paying', checkout('PENDING'), false],
      ['covered', checkout('CANCELLED', { paidUntil: new Date(Date.now() + day) }), false],
      ['custom-limit', { vehicleLimitOverride: 5 }, false],
      ['already-used', { trialClaimedAt: new Date(Date.now() - 90 * day), trialEndsAt: new Date(Date.now() - 60 * day) }, false],
    ]) {
      const { id, token } = await account(name, data);
      assert.equal((await call('/billing/experience', token)).body.trialAvailable, eligible, name);
    }

    const fresh = await account('fresh');
    const offer = (await call('/billing/experience', fresh.token)).body;
    assert.deepEqual([offer.trialDays, offer.trialPrice, offer.trialRenews], [30, { currency: 'LKR', amount: 590 }, false]);
    delete process.env.DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY;
    assert.equal((await call('/billing/experience', fresh.token)).body.trialAvailable, false, 'no trial where checkout is not set up');
    process.env.DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY = 'pdt_home_m';

    const until = new Date(Date.now() + 9 * day);
    const running = { trialClaimedAt: new Date(), trialEndsAt: until, proUntil: until };
    const renewing = await account('renewing', { ...running, ...checkout('ACTIVE', { trialEndsAt: until, paidUntil: until }) });
    const old = await account('old-trial', { ...running, manualPlanUntil: until });
    for (const [who, renews] of [[renewing, true], [old, false]]) {
      const { trialUntil, trialRenews } = (await call('/billing/experience', who.token)).body;
      assert.deepEqual([trialUntil, trialRenews], [until.toISOString(), renews]);
    }

    // Other access granted by an admin replaces the trial notice.
    const upgraded = await account('upgraded', running);
    assert.ok((await call('/billing/experience', upgraded.token)).body.trialUntil);
    const longer = new Date(Date.now() + 200 * day);
    await prisma.user.update({ where: { id: upgraded.id }, data: { proUntil: longer, manualPlanUntil: longer } });
    assert.equal((await call('/billing/experience', upgraded.token)).body.trialUntil, null);

    const [owner, reader, customer] = [await account('owner'), await account('reader'), await account('customer')];
    assert.equal((await call('/admin/experience')).status, 401);
    assert.equal((await call('/admin/experience', customer.token)).status, 404);
    assert.equal((await call('/admin/experience', customer.token, 'PATCH', settings)).status, 404);
    assert.equal((await call('/admin/experience', reader.token)).body.canManage, false);
    assert.equal((await call('/admin/experience', reader.token, 'PATCH', settings)).status, 403);
    assert.equal(await prisma.experienceConfig.count(), 0, 'refused changes save nothing');
    for (const bad of [{ trialDays: 0 }, { trialDays: 91 }, { trialDays: 1.5 }, { reason: ' ' }, { extra: true }]) {
      assert.equal((await call('/admin/experience', owner.token, 'PATCH', { ...settings, ...bad })).status, 400, JSON.stringify(bad));
    }
    assert.equal((await call('/admin/experience', owner.token, 'PATCH', settings)).status, 200);
    const saved = (await call('/admin/experience', owner.token)).body;
    assert.equal(saved.canManage, true);
    assert.equal(saved.trialDays, 7);
    assert.equal((await call('/billing/experience', fresh.token)).body.trialDays, 7);
    assert.equal((await call('/admin/experience', owner.token, 'PATCH', { ...settings, trialEnabled: false })).status, 200);
    assert.equal((await call('/billing/experience', fresh.token)).body.trialAvailable, false);
  } finally {
    server.close();
    await prisma.experienceConfig.deleteMany({ where: { id: 'main' } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  }
});
