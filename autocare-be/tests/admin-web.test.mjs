// The separate admin site: Cloudflare Access checks, cookie sessions, CSRF, revocation, the
// append-only audit log and data minimization. Cloudflare's keys come from the fake below.
// Runs only when BILLING_TEST_DATABASE_URL points to a throwaway database on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('BILLING_TEST_DATABASE_URL must be a local throwaway database');
}
const run = randomBytes(4).toString('hex');
const mail = (name) => `${name}-${run}@example.test`;
const ORIGIN = 'https://admin.example.test';
const ISSUER = 'https://team.cloudflareaccess.com';
const AUD = 'a'.repeat(64);
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: randomBytes(48).toString('hex'),
  DATABASE_URL: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  DATABASE_URL_UNPOOLED: databaseUrl ?? 'postgresql://unused:unused@127.0.0.1:1/unused',
  ADMIN_EMAILS: ['owner', 'reader', 'second', 'missing'].map(mail).join(), SUPER_ADMIN_EMAILS: mail('owner'),
  ADMIN_WEB_ORIGIN: ORIGIN, CF_ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com', CF_ACCESS_AUD: AUD,
  RESEND_API_KEY: 're_very_secret', MAIL_FROM: 'x@example.test',
});
for (const name of ['VERCEL', 'VERCEL_ENV', 'ADMIN_REQUIRE_ACCESS', 'ADMIN_DEV_EMAIL']) delete process.env[name];

const jwt = require('jsonwebtoken');
const good = generateKeyPairSync('rsa', { modulusLength: 2048 });
const forged = generateKeyPairSync('rsa', { modulusLength: 2048 });
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => String(input) === `${ISSUER}/cdn-cgi/access/certs`
  ? Response.json({ keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }) : realFetch(input, init);
const access = (email, { key = good.privateKey, kid = 'k1', ...options } = {}) =>
  jwt.sign(email ? { email } : { common_name: 'service' }, key, { algorithm: 'RS256', keyid: kid, issuer: ISSUER, audience: [AUD], expiresIn: '5m', ...options });

test('admin site', { skip: databaseUrl ? false : 'BILLING_TEST_DATABASE_URL is not set' }, async (t) => {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'pipe', env: process.env });
  const prisma = require('../dist/prisma.js').default;
  const { signToken } = require('../dist/utils/jwt.js');
  const server = require('../dist/app.js').createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => { server.close(); await prisma.$disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api/admin`;
  let count = 0;
  const send = async (method, path, { token, cookie, csrf, origin = ORIGIN, body, headers = {} } = {}) => {
    const response = await realFetch(base + path, { method, body: body && JSON.stringify(body), headers: {
      'X-Forwarded-For': `10.2.${++count >> 8}.${count & 255}`, ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(origin ? { Origin: origin } : {}), ...(token ? { 'X-RiyaLog-Access-Token': token } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...headers,
    } });
    const text = await response.text();
    return { status: response.status, text, data: text ? JSON.parse(text) : null, setCookie: response.headers.get('set-cookie') ?? '' };
  };
  const user = (name, data = {}) => prisma.user.create({ data: { name, email: mail(name), ...data } });
  const owner = await user('owner');
  const reader = await user('reader');
  const second = await user('second');
  const plain = await user('plain', { phone: '+94770000001' });
  await prisma.vehicle.create({ data: { userId: plain.id, name: 'Car', registrationNumber: 'CAB-1234', vehicleType: 'CAR', brand: 'b', model: 'm', year: 2020 } });
  const open = async (name) => {
    const token = access(mail(name));
    const r = await send('POST', '/session', { token });
    assert.equal(r.status, 201, r.text);
    return { token, cookie: r.setCookie.split(';')[0], csrf: r.data.csrf, raw: r };
  };
  const why = { reason: 'Test reason' };

  await t.test('only a genuine Access token for this application signs in', async () => {
    const bad = {
      none: undefined, garbage: 'x.y.z', forged: access(mail('owner'), { key: forged.privateKey }), 'unknown key': access(mail('owner'), { kid: 'k2' }),
      audience: access(mail('owner'), { audience: ['b'.repeat(64)] }), issuer: access(mail('owner'), { issuer: 'https://evil.cloudflareaccess.com' }),
      expired: access(mail('owner'), { expiresIn: -10 }), service: access(null),
      symmetric: jwt.sign({ email: mail('owner') }, 'x', { keyid: 'k1', issuer: ISSUER, audience: AUD, expiresIn: 60 }),
    };
    for (const [name, token] of Object.entries(bad)) {
      const r = await send('POST', '/session', { token });
      assert.deepEqual([r.status, r.data.code, r.setCookie], [401, 'access_required', ''], name);
    }
    for (const name of ['plain', 'missing', 'stranger']) assert.equal((await send('POST', '/session', { token: access(mail(name)) })).status, 403, name);
    for (const origin of ['https://riyalog.com', 'null', null]) assert.equal((await send('POST', '/session', { token: access(mail('owner')), origin })).status, 403);
  });

  await t.test('the cookie is locked down, stored only as a hash, and sign-in is audited', async () => {
    const { raw, cookie } = await open('owner');
    assert.match(raw.setCookie, /^__Host-riyalog_admin=/);
    for (const part of [/; Path=\/(;|$)/, /HttpOnly/, /Secure/, /SameSite=Strict/]) assert.match(raw.setCookie, part);
    assert.doesNotMatch(raw.setCookie, /Domain/i);
    const rows = await prisma.adminSession.findMany({ where: { userId: owner.id } });
    assert.ok(!JSON.stringify(rows).includes(cookie.split('=')[1]));
    assert.ok(rows[0].expiresAt - rows[0].createdAt <= 8 * 3_600_000 + 1000);
    assert.equal(await prisma.adminAuditLog.count({ where: { actorId: owner.id, action: 'ADMIN_SIGN_IN' } }), 1);
  });

  await t.test('each request needs the cookie and a matching Access identity', async () => {
    const s = await open('owner');
    assert.equal((await send('GET', '/settings', s)).status, 200);
    assert.equal((await send('GET', '/settings', { cookie: s.cookie })).data.code, 'access_required');
    assert.equal((await send('GET', '/settings', { token: s.token })).status, 401);
    assert.equal((await send('GET', '/settings', { ...s, token: access(mail('second')) })).data.code, 'session_expired');
  });

  await t.test('changes need the CSRF token and the exact origin', async () => {
    const s = await open('owner');
    const call = (extra) => send('POST', '/users/search', { ...s, body: {}, ...extra });
    assert.equal((await call({})).status, 200);
    for (const extra of [{ csrf: undefined }, { csrf: 'x'.repeat(43) }, { origin: 'https://riyalog.com' }, { origin: null }]) {
      assert.deepEqual([(await call(extra)).status, (await call(extra)).data.code], [403, 'csrf']);
    }
  });

  await t.test('sessions end at sign-out, revocation, idle time, expiry, suspension and token bump', async () => {
    const works = async (s) => (await send('GET', '/session', s)).status === 200;
    const row = (s) => prisma.adminSession.findMany({ where: { userId: second.id }, orderBy: { createdAt: 'desc' }, take: 1 }).then(([r]) => r.id);
    const out = await open('second');
    assert.equal((await send('DELETE', '/session', { ...out, csrf: undefined })).status, 403);
    const r = await send('DELETE', '/session', out);
    assert.equal(r.status, 204);
    assert.match(r.setCookie, /__Host-riyalog_admin=;/);
    assert.equal(await works(out), false);
    for (const data of [{ lastSeenAt: new Date(Date.now() - 31 * 60_000) }, { expiresAt: new Date(Date.now() - 1000) }]) {
      const s = await open('second');
      assert.equal(await works(s), true);
      await prisma.adminSession.update({ where: { id: await row(s) }, data });
      assert.equal(await works(s), false);
    }
    const admin = await open('owner');
    const revoked = await open('second');
    const id = await row(revoked);
    const readOnly = await open('reader');
    assert.equal((await send('POST', `/sessions/${id}/revoke`, { ...readOnly, body: why })).status, 403);
    assert.equal((await send('POST', `/sessions/${id}/revoke`, { ...admin, body: {} })).status, 400);
    assert.equal((await send('POST', `/sessions/${id}/revoke`, { ...admin, body: why })).status, 200);
    assert.equal((await send('POST', `/sessions/${id}/revoke`, { ...admin, body: why })).status, 404);
    assert.equal(await works(revoked), false);
    const bumped = await open('second');
    await prisma.user.update({ where: { id: second.id }, data: { tokenVersion: { increment: 1 } } });
    assert.equal(await works(bumped), false);
    const suspended = await open('second');
    await prisma.user.update({ where: { id: second.id }, data: { suspendedAt: new Date() } });
    assert.equal(await works(suspended), false);
    assert.equal((await send('POST', '/session', { token: access(mail('second')) })).status, 403);
  });

  await t.test('read-only admins can look but not change', async () => {
    const s = await open('reader');
    assert.equal(s.raw.data.canManage, false);
    for (const path of ['/users', '/settings', '/sessions', '/billing/health', '/audit']) assert.equal((await send('GET', path, s)).status, 200, path);
    for (const [method, path] of [['PATCH', `/users/${plain.id}/plan`], ['PATCH', `/users/${plain.id}/status`], ['PATCH', '/plans/home'], ['POST', '/billing/subscriptions/x/sync']]) {
      assert.equal((await send(method, path, { ...s, body: why })).status, 403, path);
    }
  });

  await t.test('phone numbers and registrations do not reach the admin site', async () => {
    const s = await open('owner');
    const list = await send('POST', '/users/search', { ...s, body: { search: plain.email } });
    const detail = await send('GET', `/users/${plain.id}`, s);
    assert.deepEqual([list.data.total, detail.data.user.vehicleCount], [1, 1]);
    assert.doesNotMatch(list.text + detail.text, /94770000001|CAB-1234/);
  });

  await t.test('a grant is recorded with actor and both states; the log cannot be edited', async () => {
    const s = await open('owner');
    const { updatedAt } = await prisma.user.findUnique({ where: { id: plain.id } });
    const r = await send('PATCH', `/users/${plain.id}/plan`, { ...s, body: {
      plan: 'home', billingPeriod: 'custom', expiresAt: new Date(Date.now() + 86_400_000).toISOString(), limitOverride: null, reason: 'Support ticket 12', expectedUpdatedAt: updatedAt.toISOString(),
    } });
    assert.equal(r.status, 200, r.text);
    const search = (body) => send('POST', '/audit/search', { ...s, body }).then((x) => x.data);
    const { items: [entry], total } = await search({ action: 'PLAN_CHANGE', search: plain.email });
    assert.deepEqual([total, entry.actorEmail, entry.reason, entry.before.plan, entry.after.plan], [1, owner.email, 'Support ticket 12', 'free', 'home']);
    assert.equal((await search({ action: 'SUSPEND', search: plain.email })).total, 0);
    assert.equal((await search({ search: plain.email, to: '2020-01-01' })).total, 0);
    assert.equal((await send('POST', '/audit/search', { ...s, body: { action: 'drop table' } })).status, 400);
    await assert.rejects(prisma.adminAuditLog.update({ where: { id: entry.id }, data: { reason: 'changed' } }), /cannot be changed/);
    await assert.rejects(prisma.adminAuditLog.delete({ where: { id: entry.id } }), /cannot be changed/);
    await assert.rejects(prisma.$executeRawUnsafe('TRUNCATE "AdminAuditLog"'), /cannot be changed/);
  });

  await t.test('settings name what is set without showing any secret', async () => {
    const r = await send('GET', '/settings', await open('owner'));
    assert.equal(r.data.integrations.find((i) => i.id === 'email').on, true);
    assert.equal(r.data.admins.find((a) => a.email === mail('missing')).account, 'missing');
    assert.doesNotMatch(r.text, /re_very_secret|jwt/i);
  });

  await t.test('the app token works until ADMIN_REQUIRE_ACCESS closes that door', async () => {
    const headers = { Authorization: `Bearer ${signToken({ userId: owner.id, tokenVersion: 0 })}` };
    assert.equal((await send('GET', '/users', { headers })).status, 200);
    process.env.ADMIN_REQUIRE_ACCESS = 'true';
    assert.equal((await send('GET', '/users', { headers })).status, 401);
    assert.equal((await send('GET', '/users', await open('owner'))).status, 200);
    delete process.env.ADMIN_REQUIRE_ACCESS;
  });

  await t.test('incomplete setup and a misplaced development login fail closed', async () => {
    const attempt = async (values) => {
      const saved = { ...process.env };
      Object.assign(process.env, values);
      const r = await send('POST', '/session', { origin: process.env.ADMIN_WEB_ORIGIN });
      for (const key of Object.keys(values)) if (key in saved) process.env[key] = saved[key]; else delete process.env[key];
      return r.status;
    };
    assert.equal(await attempt({ CF_ACCESS_AUD: '' }), 503);
    assert.equal(await attempt({ CF_ACCESS_TEAM_DOMAIN: 'evil.example.com' }), 503);
    const dev = { ADMIN_DEV_EMAIL: mail('owner') };
    const local = { ...dev, ADMIN_WEB_ORIGIN: 'http://localhost:5174' };
    assert.equal(await attempt(dev), 401, 'ignored for a public origin');
    assert.equal(await attempt({ ...local, VERCEL: '1' }), 401);
    assert.equal(await attempt({ ...local, NODE_ENV: 'production' }), 401);
    assert.equal(await attempt(local), 201);
  });
});
