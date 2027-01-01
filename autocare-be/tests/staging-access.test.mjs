// Staging only answers people who passed Cloudflare Access. Keys are made up, Cloudflare and PayHere
// are simulated below, and any other outside address fails the test, so nothing is charged or sent.
// The callback part writes to a throwaway database and runs only with BILLING_TEST_DATABASE_URL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, generateKeyPairSync, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import worker from '../../autocare-fe/cloudflare/worker.js';
const require = createRequire(import.meta.url);

const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('BILLING_TEST_DATABASE_URL must be a local throwaway database');
}
const TEAM = 'staging-test.cloudflareaccess.com';
const ISSUER = `https://${TEAM}`;
const AUD = 'a'.repeat(64);
const ADMIN_AUD = 'b'.repeat(64);
const OWNERS = ['first.owner@example.test', 'second.owner@example.test'];
const STAGING_API = 'https://riyalog-staging-api.vercel.app';
const HEADER = 'X-RiyaLog-Staging-Access-Token';
const webhookKey = `whsec_${randomBytes(24).toString('base64')}`;
const CRON = randomBytes(24).toString('hex');
const STAGING = {
  VERCEL: '1', VERCEL_ENV: 'production', NODE_ENV: 'production', STAGING_ACCESS_REQUIRED: 'true',
  VERCEL_PROJECT_PRODUCTION_URL: 'riyalog-staging-api.vercel.app', VERCEL_PROJECT_ID: 'prj_Zc0RGknoTuiQ1LegdZ3R4dA2sYv7',
  RIYALOG_WEB_ORIGIN: 'https://stag.riyalog.com', CF_ACCESS_TEAM_DOMAIN: TEAM, STAGING_ACCESS_AUD: AUD, STAGING_ACCESS_EMAILS: OWNERS.join(', '),
  ADMIN_WEB_ORIGIN: 'https://admin-stag.example.test', CF_ACCESS_AUD: ADMIN_AUD, ADMIN_EMAILS: OWNERS[0],
  DODO_PAYMENTS_ENVIRONMENT: 'test_mode', DODO_PAYMENTS_API_KEY: 'made-up', DODO_PAYMENTS_WEBHOOK_KEY: webhookKey,
  RIYALOG_LITE_STAGE: '1', PAYHERE_SANDBOX_MERCHANT_ID: '1200000', PAYHERE_SANDBOX_MERCHANT_SECRET: 'made-up', PAYHERE_SANDBOX_APP_ID: 'app', PAYHERE_SANDBOX_APP_SECRET: 'app',
  PAYHERE_SANDBOX_TEST_EMAILS: 'buyer@example.test', CRON_SECRET: CRON, CORS_ORIGINS: 'https://stag.riyalog.com',
};
for (const name of ['ADMIN_REQUIRE_ACCESS', 'ADMIN_DEV_EMAIL', 'RESEND_API_KEY', 'SMTP_HOST', 'RIYALOG_LITE_SIMULATION']) delete process.env[name];
Object.assign(process.env, STAGING, {
  JWT_SECRET: randomBytes(48).toString('hex'),
  DATABASE_URL: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  DATABASE_URL_UNPOOLED: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  // Lets the cron job run. A message would need a real fetch, which is refused below.
  RESEND_API_KEY: 'made-up', MAIL_FROM: 'x@example.test', API_URL: 'https://stag.riyalog.com',
});

const jwt = require('jsonwebtoken');
const { createApp } = require('../dist/app.js');
const { stagingAccessRequired, stagingAccessConfig } = require('../dist/staging/config.js');
const { signToken } = require('../dist/utils/jwt.js');

const good = generateKeyPairSync('rsa', { modulusLength: 2048 });
const forged = generateKeyPairSync('rsa', { modulusLength: 2048 });
const access = (email = OWNERS[0], { key = good.privateKey, ...options } = {}) =>
  jwt.sign(email ? { email, type: 'app' } : { common_name: 'service', type: 'app' }, key,
    { algorithm: 'RS256', keyid: 'k1', issuer: ISSUER, audience: [AUD], expiresIn: '8h', ...options });

const realFetch = globalThis.fetch;
let keysDown = false;
let subscription = null;
let base;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('http://127.0.0.1:')) return realFetch(input, init);
  if (url.endsWith('.cloudflareaccess.com/cdn-cgi/access/certs')) {
    if (keysDown) throw new TypeError('fetch failed');
    return Response.json({ keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] });
  }
  if (url.startsWith(`${STAGING_API}/`)) return realFetch(base + url.slice(STAGING_API.length), init);
  if (url.startsWith('https://sandbox.payhere.lk/merchant/v1/')) {
    if (url.endsWith('/oauth/token')) return Response.json({ access_token: 'made-up', expires_in: 600 });
    return Response.json({ status: 1, data: url.endsWith('/payments') ? subscription.payments : subscription.state });
  }
  throw new Error(`Unexpected request to ${url}`);
};

async function serve(t, env = {}) {
  const saved = { ...process.env };
  for (const [name, value] of Object.entries(env)) if (value === undefined) delete process.env[name]; else process.env[name] = value;
  t.mock.method(console, 'error', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); process.env = saved; });
  return `http://127.0.0.1:${server.address().port}`;
}
let visitor = 0;
const call = async (root, path, { method = 'GET', headers = {}, body } = {}) => {
  visitor++;
  const response = await realFetch(root + path, { method, body, headers: { 'X-Forwarded-For': `10.9.${visitor >> 8}.${visitor & 255}`, ...headers } });
  const text = await response.text();
  return { status: response.status, text, headers: response.headers, code: text.startsWith('{') ? JSON.parse(text).code : undefined };
};
const refused = { status: 403, text: '{"code":"access_required","message":"Staging access required"}' };
const isRefused = (r, name) => {
  assert.deepEqual({ status: r.status, text: r.text }, refused, name);
  assert.equal(r.headers.get('cache-control'), 'private, no-store', name);
};
const form = (fields) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });
const md5 = (value) => createHash('md5').update(value).digest('hex').toUpperCase();
const notification = (orderId, amount, code = '2', secret = 'made-up') => form({
  merchant_id: '1200000', order_id: orderId, payhere_amount: amount, payhere_currency: 'LKR', status_code: code, subscription_id: '77', payment_id: '88',
  md5sig: md5(`1200000${orderId}${amount}LKR${code}${md5(secret)}`),
});
const dodoEvent = (event, key = webhookKey) => {
  const body = JSON.stringify(event);
  const [id, timestamp] = [`evt_${randomBytes(6).toString('hex')}`, String(Math.floor(Date.now() / 1000))];
  const signature = createHmac('sha256', Buffer.from(key.slice(6), 'base64')).update(`${id}.${timestamp}.${body}`).digest('base64');
  return { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${signature}` } };
};

test('both owners get in, and RiyaLog sign-in is still needed behind Access', async (t) => {
  const root = await serve(t);
  for (const email of [...OWNERS, OWNERS[0].toUpperCase()]) {
    const headers = { [HEADER]: access(email) };
    assert.equal((await call(root, '/health', { headers })).status, 200, email);
    const vehicles = await call(root, '/api/vehicles', { headers });
    assert.deepEqual([vehicles.status, vehicles.code], [401, undefined], 'refused by requireAuth, not by the gate');
  }
});

test('every other token is refused', async (t) => {
  const root = await serve(t);
  const token = access();
  const [head, , signature] = token.split('.');
  const altered = Buffer.from(JSON.stringify({ ...jwt.decode(token), email: OWNERS[1] })).toString('base64url');
  const bad = {
    'another email': access('stranger@example.test'), 'similar email': access(`x${OWNERS[0]}`), 'no email': access(null),
    'wrong audience': access(OWNERS[0], { audience: ['c'.repeat(64)] }), 'admin audience': access(OWNERS[0], { audience: [ADMIN_AUD] }),
    'wrong issuer': access(OWNERS[0], { issuer: 'https://other.cloudflareaccess.com' }),
    expired: access(OWNERS[0], { expiresIn: -10 }), 'not valid yet': access(OWNERS[0], { notBefore: '1h' }),
    'older than 8 hours': jwt.sign({ email: OWNERS[0], iat: Math.floor(Date.now() / 1000) - 8 * 3600 - 60 }, good.privateKey, { algorithm: 'RS256', keyid: 'k1', issuer: ISSUER, audience: [AUD], expiresIn: '24h' }),
    'no expiry': jwt.sign({ email: OWNERS[0] }, good.privateKey, { algorithm: 'RS256', keyid: 'k1', issuer: ISSUER, audience: [AUD] }),
    'altered claims': `${head}.${altered}.${signature}`, 'other key': access(OWNERS[0], { key: forged.privateKey }),
    'altered signature': `${token.slice(0, -8)}${token.slice(-8) === 'AAAAAAAA' ? 'BBBBBBBB' : 'AAAAAAAA'}`,
    'missing key': access(OWNERS[0], { keyid: 'k2' }), 'no key ID': jwt.sign({ email: OWNERS[0] }, good.privateKey, { algorithm: 'RS256', issuer: ISSUER, audience: [AUD], expiresIn: '1h' }),
    RS512: access(OWNERS[0], { algorithm: 'RS512' }), symmetric: jwt.sign({ email: OWNERS[0] }, 'x', { keyid: 'k1', issuer: ISSUER, audience: AUD, expiresIn: 60 }),
    oversized: jwt.sign({ email: OWNERS[0], pad: 'x'.repeat(8200) }, good.privateKey, { algorithm: 'RS256', keyid: 'k1', issuer: ISSUER, audience: [AUD], expiresIn: '1h' }),
    garbage: 'x.y.z',
  };
  for (const [name, value] of Object.entries(bad)) isRefused(await call(root, '/api/vehicles', { headers: { [HEADER]: value } }), name);
  for (const headers of [{ 'Cf-Access-Jwt-Assertion': token }, { 'Cf-Access-Authenticated-User-Email': OWNERS[0] }, { Cookie: `CF_Authorization=${token}` },
    { Origin: 'https://stag.riyalog.com', Referer: 'https://stag.riyalog.com/app' }, { Authorization: `Bearer ${token}` }]) {
    isRefused(await call(root, '/api/vehicles', { headers }), Object.keys(headers)[0]);
  }
});

test('direct requests to application endpoints are refused, also with a RiyaLog session', async (t) => {
  const root = await serve(t);
  const json = { 'Content-Type': 'application/json', Authorization: `Bearer ${signToken({ userId: 'someone', tokenVersion: 0 })}` };
  for (const [method, path] of [
    ['GET', '/'], ['GET', '/health'], ['GET', '/api'], ['GET', '/api/auth/me'], ['POST', '/api/auth/login'], ['POST', '/api/auth/register'],
    ['GET', '/api/vehicles'], ['POST', '/api/vehicles/1/documents'], ['GET', '/api/billing/prices'], ['GET', '/api/billing/dodo'], ['POST', '/api/billing/dodo/checkout'],
    ['GET', '/api/admin/users'], ['GET', '/api/admin/audit'], ['POST', '/api/admin/session'], ['GET', '/api/records'], ['GET', '/api/expenses'], ['GET', '/api/preferences'],
    ['GET', '/api/wallet/status'], ['GET', '/api/notifications/unsubscribe'], ['POST', '/api/notifications/unsubscribe'], ['POST', '/api/contact'], ['POST', '/api/feedback'],
    // Close to a callback, but not one.
    ['GET', '/api/billing/dodo/webhook'], ['PUT', '/api/billing/dodo/webhook'], ['POST', '/api/billing/dodo/webhook/'], ['POST', '/api/billing/Dodo/webhook'], ['POST', '/api/billing/dodo/webhook/x'],
    ['POST', '/api/billing/payhere/live/notify'], ['POST', '/api/billing/payhere/sandbox%2Fnotify'], ['POST', '/api/billing/lite/simulate'], ['GET', '/api/billing/lite/notify'],
    ['POST', '/api/jobs/reminder-emails'], ['GET', '/api/jobs/reminder-emails/'], ['GET', '/api/jobs/other'],
  ]) isRefused(await call(root, path, { method, headers: json, body: method === 'GET' ? undefined : '{}' }), `${method} ${path}`);
  for (const [method, path] of [['HEAD', '/api/jobs/reminder-emails'], ['OPTIONS', '/api/vehicles'], ['OPTIONS', '/api/billing/dodo/webhook']]) {
    const r = await call(root, path, { method, headers: { Origin: 'https://stag.riyalog.com', 'Access-Control-Request-Method': 'GET' } });
    assert.deepEqual([r.status, r.headers.get('access-control-allow-origin')], [403, null], `${method} ${path}`);
  }
});

test('the staging admin site keeps working, for admin endpoints only', async (t) => {
  const root = await serve(t);
  const admin = (email, options) => ({ headers: { 'X-RiyaLog-Access-Token': access(email, { audience: [ADMIN_AUD], ...options }) } });
  assert.equal((await call(root, '/api/admin/users', admin(OWNERS[0]))).code, 'session_expired', 'through the gate, refused by the admin session check');
  isRefused(await call(root, '/api/admin/users', admin('stranger@example.test')));
  isRefused(await call(root, '/api/admin/users', admin(OWNERS[0], { audience: [AUD] })), 'the web token does not count as an admin token');
  isRefused(await call(root, '/api/admin/users', admin(OWNERS[0], { key: forged.privateKey })));
  for (const path of ['/api/vehicles', '/api/administrators', '/api/auth/me']) isRefused(await call(root, path, admin(OWNERS[0])), path);
});

test('unreachable Cloudflare keys and incomplete settings close staging', async (t) => {
  const headers = { [HEADER]: access() };
  const closed = async (env, name) => t.test(name, async (t) => {
    const r = await call(await serve(t, env), '/api/vehicles', { headers });
    assert.deepEqual([r.status, r.code], [503, 'access_unavailable']);
  });
  keysDown = true;
  await closed({ CF_ACCESS_TEAM_DOMAIN: 'unreachable.cloudflareaccess.com' }, 'keys');
  keysDown = false;
  for (const [name, env] of Object.entries({
    'no audience': { STAGING_ACCESS_AUD: undefined }, 'malformed audience': { STAGING_ACCESS_AUD: 'abc' }, 'audience of the admin site': { STAGING_ACCESS_AUD: ADMIN_AUD },
    'no team': { CF_ACCESS_TEAM_DOMAIN: undefined }, 'team with a path': { CF_ACCESS_TEAM_DOMAIN: `${TEAM}/x` }, 'another domain': { CF_ACCESS_TEAM_DOMAIN: 'cloudflareaccess.com.example.test' },
    'no emails': { STAGING_ACCESS_EMAILS: undefined }, 'one email': { STAGING_ACCESS_EMAILS: OWNERS[0] }, 'three emails': { STAGING_ACCESS_EMAILS: [...OWNERS, 'x@example.test'].join() },
    'a whole domain': { STAGING_ACCESS_EMAILS: `${OWNERS[0]},*@example.test` }, 'the same email twice': { STAGING_ACCESS_EMAILS: `${OWNERS[0]},${OWNERS[0]}` },
  })) await closed(env, name);
});

test('staging cannot start unprotected, and production is never asked for a token', async (t) => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  const signs = ['STAGING_ACCESS_REQUIRED', 'VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_PROJECT_ID', 'RIYALOG_WEB_ORIGIN'];
  const required = (env) => {
    process.env = { ...saved };
    for (const name of signs) delete process.env[name];
    Object.assign(process.env, env);
    return stagingAccessRequired();
  };
  const all = Object.fromEntries(signs.map((name) => [name, STAGING[name]]));
  assert.equal(required(all), true);
  const without = (name) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== name));
  assert.equal(required(without('VERCEL_PROJECT_ID')), true, 'the ID is an extra sign, not a needed one');
  assert.throws(() => required(without('STAGING_ACCESS_REQUIRED')), /STAGING_ACCESS_REQUIRED/);
  assert.throws(() => required({ ...all, STAGING_ACCESS_REQUIRED: 'false' }), /STAGING_ACCESS_REQUIRED/);
  assert.throws(() => required(without('VERCEL_PROJECT_PRODUCTION_URL')), /VERCEL_PROJECT_PRODUCTION_URL/);
  assert.throws(() => required({ VERCEL_PROJECT_ID: STAGING.VERCEL_PROJECT_ID }), /STAGING_ACCESS_REQUIRED.*VERCEL_PROJECT_PRODUCTION_URL/);
  assert.throws(() => required({ ...all, RIYALOG_WEB_ORIGIN: 'https://riyalog.com' }), /RIYALOG_WEB_ORIGIN/);

  const production = { VERCEL_PROJECT_PRODUCTION_URL: 'autocare-be.vercel.app', VERCEL_PROJECT_ID: 'prj_production' };
  assert.equal(required(production), false);
  assert.equal(required({}), false);
  assert.throws(() => required({ ...production, STAGING_ACCESS_REQUIRED: 'true' }), /VERCEL_PROJECT_PRODUCTION_URL.*another project/);
  process.env = { ...saved };
  assert.ok(stagingAccessConfig());

  await t.test('production answers as before', async (t) => {
    const root = await serve(t, { ...production, STAGING_ACCESS_REQUIRED: undefined, RIYALOG_WEB_ORIGIN: undefined });
    const health = await call(root, '/health');
    assert.deepEqual([health.status, health.headers.get('cache-control')], [200, null]);
    assert.equal((await call(root, '/api/vehicles')).status, 401);
    const preflight = await call(root, '/api/vehicles', { method: 'OPTIONS', headers: { Origin: 'https://stag.riyalog.com', 'Access-Control-Request-Method': 'GET' } });
    assert.deepEqual([preflight.status, preflight.headers.get('access-control-allow-origin')], [204, 'https://stag.riyalog.com']);
  });
});

test('callbacks need their own proof, and are open only while it is configured', async (t) => {
  const root = await serve(t);
  const id = '00000000-0000-4000-8000-000000000000';
  const notify = { dodo: '/api/billing/dodo/webhook', recurring: '/api/billing/payhere/sandbox/notify', prepaid: '/api/billing/lite/notify' };
  assert.equal((await call(root, notify.dodo, dodoEvent({ type: 'ignored' }))).status, 200);
  assert.equal((await call(root, notify.dodo, dodoEvent({ type: 'ignored' }, `whsec_${randomBytes(24).toString('base64')}`))).status, 401);
  assert.equal((await call(root, notify.dodo, { method: 'POST', body: 'x' })).status, 401);
  for (const path of [notify.recurring, notify.prepaid]) {
    assert.equal((await call(root, path, form({ order_id: 'x' }))).status, 400, path);
    assert.equal((await call(root, path, notification(id, '590.00', '2', 'guess'))).status, 403, path);
  }
  for (const headers of [{}, { Authorization: 'Bearer guess' }, { [HEADER]: access() }]) {
    assert.equal((await call(root, '/api/jobs/reminder-emails', { headers })).status, 401);
  }
  await t.test('without provider settings', async (t) => {
    const closed = await serve(t, { DODO_PAYMENTS_WEBHOOK_KEY: undefined, PAYHERE_SANDBOX_MERCHANT_SECRET: undefined, CRON_SECRET: undefined });
    for (const path of Object.values(notify)) isRefused(await call(closed, path, notification(id, '590.00')), path);
    isRefused(await call(closed, '/api/jobs/reminder-emails', { headers: { Authorization: 'Bearer undefined' } }));
  });
});

test('the staging Worker and the API agree', async (t) => {
  base = await serve(t);
  const env = { DEPLOYMENT_ENV: 'staging', ASSETS: { fetch: async () => new Response('missing', { status: 404 }) } };
  const browse = (path, headers = {}, country = 'US') => {
    const request = new Request(`https://stag.riyalog.com${path}`, { headers });
    Object.defineProperty(request, 'cf', { value: { country } });
    return worker.fetch(request, env);
  };
  const signedIn = { 'Cf-Access-Jwt-Assertion': access() };
  assert.equal((await browse('/api/vehicles')).status, 403);
  assert.equal((await browse('/api/vehicles', { 'Cf-Access-Jwt-Assertion': access('stranger@example.test') })).status, 403);
  assert.equal((await browse('/api/vehicles', { 'Cf-Access-Jwt-Assertion': 'x', [HEADER]: access() })).status, 403, 'a copy sent by the client is replaced');
  assert.equal((await browse('/api/vehicles', signedIn)).status, 401);
  assert.equal((await (await browse('/api/billing/prices', signedIn, 'US')).json()).currency, 'USD');
  assert.equal((await (await browse('/api/billing/prices', { ...signedIn, 'X-RiyaLog-Staging-Country': 'US' }, 'LK')).json()).currency, 'LKR');
});

test('valid sandbox callbacks and the cron job work without an Access token', { skip: databaseUrl ? false : 'BILLING_TEST_DATABASE_URL is not set' }, async (t) => {
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { cwd: new URL('../', import.meta.url), stdio: 'pipe', env: process.env });
  const prisma = require('../dist/prisma.js').default;
  const root = await serve(t);
  const users = [];
  const buyer = async (email) => { const user = await prisma.user.create({ data: { name: 'Buyer', email } }); users.push(user.id); return user; };
  t.after(async () => { await prisma.user.deleteMany({ where: { id: { in: users } } }); await prisma.$disconnect(); });
  const order = (userId, mode) => prisma.proCheckout.create({ data: { userId, mode } });
  const state = async (userId, id) => {
    const [user, row] = await Promise.all([prisma.user.findUnique({ where: { id: userId } }), prisma.proCheckout.findUnique({ where: { id } })]);
    return { proUntil: user.proUntil?.getTime() ?? null, status: row.status };
  };

  await t.test('prepaid PayHere', async () => {
    const user = await buyer(`prepaid-${randomBytes(4).toString('hex')}@example.test`);
    const { id } = await order(user.id, 'lite-sandbox-v1:homeMonth');
    const path = '/api/billing/lite/notify';
    assert.equal((await call(root, path, notification(id, '1.00'))).status, 403, 'signed, but not the price of this order');
    assert.equal((await call(root, path, notification(id, '390.00', '2', 'guess'))).status, 403);
    assert.deepEqual(await state(user.id, id), { proUntil: null, status: 'PENDING' });
    assert.equal((await call(root, path, notification(id, '390.00'))).status, 200);
    const paid = await state(user.id, id);
    assert.ok(paid.proUntil > Date.now() && paid.status === 'PAID');
    assert.equal((await call(root, path, notification(id, '390.00'))).status, 200);
    assert.deepEqual(await state(user.id, id), paid, 'a repeat adds nothing');
  });

  await t.test('recurring PayHere', async () => {
    const user = await buyer('buyer@example.test');
    const { id } = await order(user.id, 'sandbox');
    const now = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 19).replace('T', ' ');
    subscription = {
      state: { order_id: id, amount: 590, currency: 'LKR', status: 'ACTIVE', recurring: 'charged every month' },
      payments: [{ order_id: id, payment_id: 88, status: 'RECEIVED', currency: 'LKR', amount: 590, date: now }],
    };
    const path = '/api/billing/payhere/sandbox/notify';
    assert.equal((await call(root, path, notification(id, '590.00', '2', 'guess'))).status, 403);
    assert.equal((await state(user.id, id)).proUntil, null);
    assert.equal((await call(root, path, notification(id, '590.00'))).status, 204);
    const paid = await state(user.id, id);
    assert.ok(paid.proUntil > Date.now() && paid.status === 'ACTIVE');
    assert.equal((await call(root, path, notification(id, '590.00'))).status, 204);
    assert.deepEqual(await state(user.id, id), paid, 'a repeat adds nothing');
  });

  await t.test('reminder emails', async () => {
    const run = await call(root, '/api/jobs/reminder-emails', { headers: { Authorization: `Bearer ${CRON}` } });
    assert.deepEqual([run.status, run.text], [200, '{"sent":0,"failed":0}']);
  });
});
