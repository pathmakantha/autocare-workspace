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

test('a free account can claim one Home trial, including concurrent requests', { skip: !databaseUrl }, async () => {
  process.env.DATABASE_URL = databaseUrl;
  process.env.DATABASE_URL_UNPOOLED = databaseUrl;
  process.env.JWT_SECRET = randomBytes(48).toString('hex');
  process.env.NODE_ENV = 'test';
  const adminEmail = mail('trial-admin');
  const prisma = require('../dist/prisma').default;
  const { claimTrial, experience, updateAdminExperience } = require('../dist/controllers/experience.controller');
  const { vehiclePlan } = require('../dist/utils/vehiclePlan');
  const email = `trial-${randomUUID()}@example.test`;
  const user = await prisma.user.create({ data: { name: 'Trial test', email } });
  const admin = await prisma.user.create({ data: { name: 'Trial admin', email: adminEmail } });
  const another = await prisma.user.create({ data: { name: 'Second trial test', email: `trial-${randomUUID()}@example.test` } });
  const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this; },
    set() { return this; }, json(body) { this.body = body; return this; } });
  const call = async (handler) => {
    const res = response();
    await handler({ userId: user.id }, res);
    return res;
  };
  try {
    const before = await call(experience);
    assert.equal(before.body.trialAvailable, false);
    assert.equal((await call(claimTrial)).statusCode, 409);
    const enabled = response();
    await updateAdminExperience({ userId: admin.id, adminEmail, tokenVersion: 0, body: {
      onboardingEnabled: true, checklistEnabled: true, trialEnabled: true, trialDays: 30, reason: 'Explicit isolated test enable',
    } }, enabled);
    assert.equal(enabled.statusCode, 200);
    assert.equal((await call(experience)).body.trialAvailable, true);
    assert.equal(before.body.trialDays, 30);
    const [first, second] = await Promise.all([call(claimTrial), call(claimTrial)]);
    assert.deepEqual([first.statusCode, second.statusCode].sort(), [200, 409]);
    const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.ok(current.trialClaimedAt);
    assert.equal(current.proUntil.toISOString(), current.trialEndsAt.toISOString());
    assert.equal(current.manualPlanUntil.toISOString(), current.trialEndsAt.toISOString());
    assert.equal((await vehiclePlan(user.id)).tier, 'home');
    const after = await call(experience);
    assert.equal(after.body.trialAvailable, false);
    assert.equal(new Date(after.body.trialUntil).toISOString(), current.trialEndsAt.toISOString());
    assert.equal((await call(claimTrial)).statusCode, 409);
    await prisma.user.update({ where: { id: user.id }, data: { proUntil: new Date(Date.now() - 1000) } });
    assert.equal((await vehiclePlan(user.id)).tier, 'free');
    const expired = await call(experience);
    assert.equal(expired.body.trialAvailable, false);
    assert.equal(expired.body.trialUntil, null);
    const change = async (trialEnabled, trialDays) => {
      const res = response();
      await updateAdminExperience({ userId: admin.id, adminEmail, tokenVersion: 0, body: {
        onboardingEnabled: true, checklistEnabled: true, trialEnabled, trialDays, reason: 'Trial test setting',
      } }, res);
      assert.equal(res.statusCode, 200);
    };
    await change(false, 14);
    const blocked = response();
    await claimTrial({ userId: another.id }, blocked);
    assert.equal(blocked.statusCode, 409);
    await change(true, 14);
    const allowed = response();
    await claimTrial({ userId: another.id }, allowed);
    assert.equal(allowed.statusCode, 200);
    const days = (new Date(allowed.body.trialUntil).getTime() - Date.now()) / 86_400_000;
    assert.ok(days > 13.99 && days <= 14);
    assert.equal(await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'EXPERIENCE_CONFIG' } }), 3);
  } finally {
    await prisma.experienceConfig.deleteMany({ where: { id: 'main' } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, another.id, admin.id] } } });
    await prisma.$disconnect();
  }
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
    assert.equal((await call('/billing/trial', undefined, 'POST')).status, 401);

    const [owner, reader, customer] = [await account('owner'), await account('reader'), await account('customer')];
    const defaultUser = await account('default-disabled');
    assert.equal((await call('/billing/experience', defaultUser.token)).body.trialAvailable, false);
    assert.equal((await call('/billing/trial', defaultUser.token, 'POST')).status, 409);
    assert.equal((await call('/admin/experience', owner.token, 'PATCH', settings)).status, 200);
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
      const before = await prisma.user.findUniqueOrThrow({ where: { id } });
      assert.equal((await call('/billing/experience', token)).body.trialAvailable, eligible, name);
      assert.equal((await call('/billing/trial', token, 'POST')).status, eligible ? 200 : 409, name);
      assert.equal((await call('/billing/trial', token, 'POST')).status, 409, `${name} again`);
      const after = await prisma.user.findUniqueOrThrow({ where: { id } });
      if (!eligible) assert.deepEqual(after, before, `${name} is unchanged`);
    }

    // Other access granted by an admin replaces the trial notice.
    const upgraded = await account('upgraded');
    await call('/billing/trial', upgraded.token, 'POST');
    assert.ok((await call('/billing/experience', upgraded.token)).body.trialUntil);
    const longer = new Date(Date.now() + 200 * day);
    await prisma.user.update({ where: { id: upgraded.id }, data: { proUntil: longer, manualPlanUntil: longer } });
    assert.equal((await call('/billing/experience', upgraded.token)).body.trialUntil, null);

    assert.equal((await call('/admin/experience')).status, 401);
    assert.equal((await call('/admin/experience', customer.token)).status, 404);
    assert.equal((await call('/admin/experience', customer.token, 'PATCH', settings)).status, 404);
    assert.equal((await call('/admin/experience', reader.token)).body.canManage, false);
    assert.equal((await call('/admin/experience', reader.token, 'PATCH', settings)).status, 403);
    assert.equal(await prisma.experienceConfig.count(), 1, 'refused changes save nothing');
    for (const bad of [{ trialDays: 0 }, { trialDays: 91 }, { trialDays: 1.5 }, { reason: ' ' }, { extra: true }]) {
      assert.equal((await call('/admin/experience', owner.token, 'PATCH', { ...settings, ...bad })).status, 400, JSON.stringify(bad));
    }
    assert.equal((await call('/admin/experience', owner.token, 'PATCH', settings)).status, 200);
    const saved = (await call('/admin/experience', owner.token)).body;
    assert.equal(saved.canManage, true);
    assert.equal(saved.trialDays, 7);
  } finally {
    server.close();
    await prisma.experienceConfig.deleteMany({ where: { id: 'main' } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  }
});
