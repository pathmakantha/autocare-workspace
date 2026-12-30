import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { loginLimiter, billingAccountLimiter } = require('../dist/middleware/rateLimit.middleware.js');

test('credential and billing limits cover both account and IP rotation', async (t) => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.post('/login', loginLimiter, (_req, res) => res.sendStatus(200));
  app.post('/billing', (req, _res, next) => { req.userId = req.body.userId; next(); }, billingAccountLimiter, (_req, res) => res.sendStatus(200));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const send = async (path, ip, body) => (await fetch(url + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify(body),
  })).status;

  for (let i = 0; i < 10; i++) assert.equal(await send('/login', `192.0.2.${i + 1}`, { email: 'Buyer@Example.test' }), 200);
  assert.equal(await send('/login', '192.0.2.11', { email: 'buyer@example.test' }), 429, 'one account across IPs');

  for (let i = 0; i < 30; i++) assert.equal(await send('/login', '198.51.100.1', { email: `other${i}@example.test` }), 200);
  assert.equal(await send('/login', '198.51.100.1', { email: 'next@example.test' }), 429, 'one IP across accounts');

  for (let i = 0; i < 20; i++) assert.equal(await send('/billing', `203.0.113.${i + 1}`, { userId: 'account-a' }), 200);
  assert.equal(await send('/billing', '203.0.113.21', { userId: 'account-a' }), 429, 'one account across IPs');
  assert.equal(await send('/billing', '203.0.113.21', { userId: 'account-b' }), 200, 'another account retains its budget');
});
