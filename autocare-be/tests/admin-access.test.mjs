import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.ADMIN_EMAILS = 'owner@example.test,reader@example.test';
process.env.SUPER_ADMIN_EMAILS = 'owner@example.test';

const actor = (id, email, suspendedAt = null) => ({ id, email, suspendedAt, tokenVersion: 0 });
const accounts = {
  owner: actor('owner', 'owner@example.test'),
  reader: actor('reader', 'reader@example.test'),
  ordinary: actor('ordinary', 'ordinary@example.test'),
  suspended: actor('suspended', 'suspended@example.test', new Date()),
};
const now = new Date();
let target = {
  id: 'target', name: 'Example user', email: 'example@example.test', phone: null,
  createdAt: now, updatedAt: now, proUntil: null, homePlusUntil: null, manualPlanUntil: null,
  manualBillingPeriod: null, vehicleLimitOverride: null, suspendedAt: null, tokenVersion: 0,
  _count: { vehicles: 5 }, proCheckouts: [],
};
let audit = [];
const db = {
  $queryRaw: async () => [],
  $transaction: async (fn) => fn(db),
  user: {
    findUnique: async ({ where }) => accounts[where.id] ?? (where.id === 'target' ? target : null),
    update: async ({ data }) => {
      const { tokenVersion, ...rest } = data;
      target = { ...target, ...rest, tokenVersion: target.tokenVersion + (tokenVersion?.increment ?? 0), updatedAt: new Date() };
      return target;
    },
  },
  planConfig: { findMany: async () => [], findUnique: async () => null },
  adminAuditLog: { create: async ({ data }) => { audit.push(data); return data; } },
  passwordResetCode: { deleteMany: async () => ({ count: 0 }) },
};
// Inject a local mock before loading Prisma. No database or real account is accessed.
globalThis.prisma = db;
const { signToken } = require('../dist/utils/jwt.js');
const router = require('../dist/routes/admin.routes.js').default;
const express = require('express');
const app = express();
app.use(express.json());
app.use('/admin', router);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/admin`;
const patch = (actorId, path, body) => fetch(base + path, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', ...(actorId ? { Authorization: 'Bearer ' + signToken({ userId: actorId, tokenVersion: 0 }) } : {}) },
  body: JSON.stringify(body),
});
const grant = () => ({
  plan: 'homePlus', billingPeriod: 'custom', expiresAt: new Date(Date.now() + 86400000).toISOString(),
  limitOverride: 8, reason: 'Test complimentary grant', notify: false, expectedUpdatedAt: target.updatedAt.toISOString(),
});
test('admin permissions, payment guard, audit and suspension', async (t) => {
  await t.test('anonymous, normal, read-only and suspended accounts cannot mutate', async () => {
    for (const [id, code] of [[null, 401], ['ordinary', 404], ['reader', 403], ['suspended', 401]]) {
      assert.equal((await patch(id, '/users/target/plan', grant())).status, code);
    }
    assert.equal(audit.length, 0);
  });
  await t.test('paid coverage blocks manual changes', async () => {
    target.proCheckouts = [{ status: 'ACTIVE' }];
    assert.equal((await patch('owner', '/users/target/plan', grant())).status, 409);
    assert.equal(audit.length, 0);
    target.proCheckouts = [];
  });
  await t.test('manual Home Plus grant updates entitlements and records audit', async () => {
    const response = await patch('owner', '/users/target/plan', grant());
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.user.plan, 'homePlus');
    assert.equal(data.user.vehicleLimit, 8);
    assert.equal(data.user.vehicleCount, 5);
    assert.equal(data.user.complimentary, true);
    assert.equal(audit[0].before.plan, 'free');
    assert.equal(audit[0].after.plan, 'homePlus');
    assert.equal(audit[0].actorId, 'owner');
  });
  await t.test('suspending preserves records and revokes sessions', async () => {
    const response = await patch('owner', '/users/target/status', { suspended: true, reason: 'Test suspension', expectedUpdatedAt: target.updatedAt.toISOString() });
    assert.equal(response.status, 200);
    assert.ok(target.suspendedAt);
    assert.equal(target.tokenVersion, 1);
    assert.equal(target._count.vehicles, 5);
    assert.equal(audit.at(-1).action, 'SUSPEND');
  });
});
test.after(() => new Promise((resolve) => server.close(resolve)));
