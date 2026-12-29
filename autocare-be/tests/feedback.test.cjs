const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL ||= 'postgresql://unused:unused@127.0.0.1:1/unused';
const { Prisma } = require('@prisma/client');

const rows = new Map();
let failure = null;
require.cache[require.resolve('../dist/prisma')] = {
  exports: {
    user: { findUnique: async ({ where }) => (where.id === 'user-1' ? { id: 'user-1', tokenVersion: 0 } : null) },
    appFeedback: {
      create: async ({ data }) => {
        if (failure) throw failure;
        if (rows.has(data.id)) throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' });
        rows.set(data.id, data);
        return data;
      },
    },
  },
};
const mails = [];
let mailFails = false;
require.cache[require.resolve('../dist/utils/mailer')] = {
  exports: {
    isMailConfigured: true,
    sendMail: async (mail) => {
      if (mailFails) throw new Error('mail down');
      mails.push(mail);
      return { delivered: true };
    },
  },
};
const { createApp } = require('../dist/app');
const { signToken } = require('../dist/utils/jwt');

const body = (extra) => ({ requestId: randomUUID(), rating: 4, platform: 'web', appVersion: '1.0.0', language: 'si', ...extra });

test('app feedback', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/api/feedback`;
  const send = (payload, headers = {}) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(payload) });

  await t.test('a guest submission is stored once and mailed once when retried', async () => {
    const payload = body({ rating: 1, message: '  Slow on my phone  ' });
    assert.equal((await send(payload)).status, 201);
    const retry = await send(payload);
    assert.equal(retry.status, 201);
    assert.deepEqual(await retry.json(), { ok: true });
    assert.equal(rows.size, 1);
    assert.equal(rows.get(payload.requestId).userId, null);
    assert.equal(rows.get(payload.requestId).message, 'Slow on my phone');
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, 'support@riyalog.com');
    assert.match(mails[0].text, /From: guest/);
  });

  await t.test('a signed-in submission is linked to the account; the email does not identify it', async () => {
    const payload = body();
    const token = signToken({ userId: 'user-1', tokenVersion: 0 });
    assert.equal((await send(payload, { Authorization: `Bearer ${token}` })).status, 201);
    assert.equal(rows.get(payload.requestId).userId, 'user-1');
    assert.equal(rows.get(payload.requestId).message, null);
    assert.ok(!mails.at(-1).text.includes('user-1'));
  });

  await t.test('an invalid session is rejected, not recorded as a guest', async () => {
    const before = rows.size;
    assert.equal((await send(body(), { Authorization: 'Bearer nope' })).status, 401);
    assert.equal(rows.size, before);
  });

  await t.test('invalid input is rejected', async () => {
    const before = rows.size;
    for (const extra of [{ rating: 6 }, { message: 'x'.repeat(2001) }, { userId: 'user-1' }]) {
      assert.equal((await send(body(extra))).status, 400);
    }
    assert.equal(rows.size, before);
  });

  await t.test('a failed email keeps the feedback; a failed save is an error', async () => {
    mailFails = true;
    const payload = body();
    assert.equal((await send(payload)).status, 201);
    assert.ok(rows.has(payload.requestId));
    failure = new Error('database down');
    assert.equal((await send(body())).status, 500);
    failure = null;
  });

  await t.test('feedback cannot be read back, and one address is rate limited', async () => {
    assert.equal((await fetch(url)).status, 404);
    // Nine POSTs so far: the tenth is accepted, the next is not.
    assert.equal((await send(body())).status, 201);
    assert.equal((await send(body())).status, 429);
  });
});
