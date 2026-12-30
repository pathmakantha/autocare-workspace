// The separate admin site: Cloudflare Access checks, cookie sessions, CSRF, revocation, the
// append-only audit log and data minimization. Cloudflare's keys come from the fake below.
// Runs only when BILLING_TEST_DATABASE_URL points to a throwaway database on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { lockTools } from './helpers/locks.mjs';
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
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { cwd: new URL('../', import.meta.url), stdio: 'pipe', env: process.env });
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
  const { hold, waiting } = lockTools(prisma);
  const bearer = (id, tokenVersion = 0) => ({ headers: { Authorization: `Bearer ${signToken({ userId: id, tokenVersion })}` } });
  const withoutSite = async (fn) => {
    const origin = process.env.ADMIN_WEB_ORIGIN;
    delete process.env.ADMIN_WEB_ORIGIN;
    try { return await fn(); } finally { process.env.ADMIN_WEB_ORIGIN = origin; }
  };
  const planBody = async (id, days = 1) => ({ plan: 'home', billingPeriod: 'custom', expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(), limitOverride: null, reason: 'Race test',
    expectedUpdatedAt: (await prisma.user.findUnique({ where: { id } })).updatedAt.toISOString() });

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

  await t.test('admins can read app feedback; guests stay anonymous', async () => {
    const s = await open('reader');
    const empty = await send('GET', '/feedback', s);
    const at = (minutes) => new Date(Date.now() - minutes * 60_000);
    const base = { platform: 'web', appVersion: '1.0.0', language: 'si' };
    const [guest, signedIn] = [`guest-${run}`, `user-${run}`];
    await prisma.appFeedback.createMany({ data: [
      { ...base, id: guest, rating: 1, message: 'Slow', createdAt: at(2) }, { ...base, id: signedIn, rating: 5, userId: plain.id, createdAt: at(1) },
    ] });
    const list = await send('GET', '/feedback', s);
    assert.deepEqual([list.status, list.data.total, list.data.all], [200, empty.data.total + 2, empty.data.all + 2]);
    assert.deepEqual(list.data.items.slice(0, 2).map((i) => [i.id, i.rating, i.message, i.user]), [
      [signedIn, 5, null, { id: plain.id, name: 'plain', email: plain.email }], [guest, 1, 'Slow', null],
    ]);
    assert.doesNotMatch(list.text, /94770000001|userId/);
    const low = await send('POST', '/feedback/search', { ...s, body: { rating: 1 } });
    assert.ok(low.data.items.every((i) => i.rating === 1) && low.data.items.some((i) => i.id === guest));
    assert.equal(low.data.all, list.data.all);
    assert.equal((await send('GET', '/feedback?rating=9', s)).status, 400);
    assert.equal((await send('GET', '/feedback')).status, 401);
    assert.equal((await send('GET', '/feedback', bearer(plain.id))).status, 401);
    assert.equal(await withoutSite(async () => (await send('GET', '/feedback', bearer(plain.id))).status), 404);
    await prisma.appFeedback.deleteMany({ where: { id: { in: [guest, signedIn] } } });
  });

  await t.test('phone numbers and registrations do not reach the admin site', async () => {
    const s = await open('owner');
    const list = await send('POST', '/users/search', { ...s, body: { search: plain.email } });
    const detail = await send('GET', `/users/${plain.id}`, s);
    assert.deepEqual([list.data.total, detail.data.user.vehicleCount], [1, 1]);
    assert.doesNotMatch(list.text + detail.text, /94770000001|CAB-1234/);

    const target = await user('private', { phone: '+94770000002' });
    await prisma.checkoutIntent.create({ data: { userId: target.id, mode: 'dodo_live', plan: 'home', period: 'month', currency: 'LKR', updatedAt: new Date(Date.now() - 3_600_000) } });
    const app = bearer(owner.id);
    const dropOffs = await send('GET', '/drop-offs', s);
    assert.ok(dropOffs.data.people.some((p) => p.userId === target.id));
    assert.doesNotMatch(dropOffs.text, /94770000002/);
    assert.equal((await send('GET', '/drop-offs', app)).status, 401);
    assert.match(await withoutSite(async () => (await send('GET', '/drop-offs', app)).text), /94770000002/);
    // The same changes answer with the phone number for the app's panel only.
    const checkPanel = async (session, expected) => {
      const plan = await send('PATCH', `/users/${target.id}/plan`, { ...session, body: await planBody(target.id) });
      assert.deepEqual([plan.status, plan.data.user.phone, plan.data.user.plan], [200, expected, 'home']);
      for (const suspended of [true, false]) {
        const { updatedAt } = await prisma.user.findUnique({ where: { id: target.id } });
        const status = await send('PATCH', `/users/${target.id}/status`, { ...session, body: { suspended, reason: 'Test reason', expectedUpdatedAt: updatedAt.toISOString() } });
        assert.deepEqual([status.status, status.data.user.phone, !!status.data.user.suspendedAt], [200, expected, suspended]);
      }
    };
    await checkPanel(s, undefined);
    await withoutSite(() => checkPanel(app, '+94770000002'));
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

  const changes = async (id) => {
    const event = `event-${++count}-${run}`;
    await prisma.billingEvent.create({ data: { mode: 'live', id: event, type: 'x', status: 'FAILED' } });
    return [
      ['PATCH', `/users/${id}/plan`, await planBody(id)],
      ['PATCH', `/users/${id}/status`, { suspended: true, reason: 'Race test', expectedUpdatedAt: (await planBody(id)).expectedUpdatedAt }],
      ['POST', `/users/${id}/password-reset`, { reason: 'Race test' }],
      ['PATCH', '/plans/home', { vehicleLimit: 99, manualGrantsEnabled: true, reason: 'Race test' }],
      ['POST', `/billing/events/live/${event}/review`, { reason: 'Race test' }],
    ];
  };
  /** Everything a refused change could have touched. */
  const state = async (id) => JSON.stringify([
    await prisma.user.findUnique({ where: { id } }), await prisma.planConfig.findMany({ orderBy: { id: 'asc' } }), await prisma.passwordResetCode.count(),
    await prisma.billingEvent.findMany({ orderBy: [{ mode: 'asc' }, { id: 'asc' }] }), await prisma.adminAuditLog.count(),
  ]);

  await t.test('a change that is under way when its session is revoked does not commit', async () => {
    const target = await user('race1');
    const endings = {
      revoked: (db, id) => db.adminSession.update({ where: { id }, data: { revokedAt: new Date() } }),
      'idle for too long': (db, id) => db.adminSession.update({ where: { id }, data: { lastSeenAt: new Date(Date.now() - 31 * 60_000) } }),
      'password changed': (db) => db.user.update({ where: { id: owner.id }, data: { tokenVersion: { increment: 1 } } }),
    };
    for (const [name, end] of Object.entries(endings)) for (const [method, path, body] of await changes(target.id)) {
      const s = await open('owner');
      const { id } = await prisma.adminSession.findFirst({ where: { userId: owner.id }, orderBy: { createdAt: 'desc' } });
      const before = await state(target.id);
      const release = await hold((db) => end(db, id));
      const pending = send(method, path, { ...s, body }); // Passes the first check: the ending is not committed yet.
      await waiting(1);
      await release();
      const r = await pending;
      assert.deepEqual([r.status, r.data.code], [401, 'session_expired'], `${name}: ${path}`);
      assert.equal(await state(target.id), before, `${name}: ${path}`);
    }
  });

  await t.test('the app token is checked again in the same way', async () => {
    const target = await user('race2');
    await withoutSite(async () => { for (const [method, path, body] of await changes(target.id)) {
      const { tokenVersion } = await prisma.user.findUnique({ where: { id: owner.id } });
      const before = await state(target.id);
      const release = await hold((db) => db.user.update({ where: { id: owner.id }, data: { tokenVersion: { increment: 1 } } }));
      const pending = send(method, path, { ...bearer(owner.id, tokenVersion), body });
      await waiting(1);
      await release();
      assert.equal((await pending).status, 401, path);
      assert.equal(await state(target.id), before, path);
    } });
  });

  await t.test('a revocation waits for a change that came first, so nothing commits after it', async () => {
    const target = await user('race3');
    const worker = await open('owner');
    const { id } = await prisma.adminSession.findFirst({ where: { userId: owner.id }, orderBy: { createdAt: 'desc' } });
    const other = await open('owner');
    const release = await hold((db) => db.$queryRaw`SELECT id FROM "User" WHERE id = ${target.id} FOR UPDATE`);
    const change = send('PATCH', `/users/${target.id}/plan`, { ...worker, body: await planBody(target.id) });
    await waiting(1);
    let revoked = false;
    const revoke = send('POST', `/sessions/${id}/revoke`, { ...other, body: why }).then((r) => { revoked = true; return r; });
    await waiting(2);
    assert.equal(revoked, false);
    await release();
    assert.deepEqual([(await change).status, (await revoke).status], [200, 200]);
    const { revokedAt } = await prisma.adminSession.findUnique({ where: { id } });
    assert.ok(revokedAt);
    assert.equal((await send('PATCH', `/users/${target.id}/plan`, { ...worker, body: await planBody(target.id, 2) })).status, 401);
  });

  await t.test('two sessions that revoke each other at once do not deadlock, and only one succeeds', async () => {
    for (let i = 0; i < 5; i++) {
      const pair = [];
      for (let n = 0; n < 2; n++) pair.push({ ...await open('owner'), id: (await prisma.adminSession.findFirst({ where: { userId: owner.id }, orderBy: { createdAt: 'desc' } })).id });
      const [a, b] = pair;
      const release = await hold((db) => db.$queryRaw`SELECT id FROM "AdminSession" WHERE id IN (${a.id}, ${b.id}) ORDER BY id FOR UPDATE`);
      const both = [send('POST', `/sessions/${b.id}/revoke`, { ...a, body: why }), send('POST', `/sessions/${a.id}/revoke`, { ...b, body: why })];
      await waiting(2);
      await release();
      assert.deepEqual((await Promise.all(both)).map((r) => r.status).sort(), [200, 401]);
    }
  });

  await t.test('test records cannot push live ones out of the account history', async () => {
    const buyer = await user('history');
    const at = (minutes) => new Date(Date.now() - minutes * 60_000);
    const checkout = (mode, i, minutes) => ({ userId: buyer.id, mode, subscriptionId: `${mode}_${i}_${run}`, status: 'STOPPED', paidUntil: at(1), createdAt: at(minutes) });
    const payment = (mode, i, minutes) => ({ userId: buyer.id, mode, providerPaymentId: `${mode}_${i}_${run}`, plan: 'home', period: 'month', status: 'succeeded', currency: 'LKR', amount: 1, paidAt: at(minutes) });
    const rows = (make) => [...Array.from({ length: 30 }, (_, i) => make('dodo_test', i, i)), ...Array.from({ length: 3 }, (_, i) => make('dodo_live', i, 1000 + i))];
    await prisma.proCheckout.createMany({ data: rows(checkout) });
    await prisma.billingPayment.createMany({ data: rows(payment) });
    const s = await open('owner');
    const history = async (query, as = s) => {
      const { status, data } = await send('GET', `/users/${buyer.id}${query}`, as);
      assert.equal(status, 200);
      const tests = (list) => [list.filter((r) => !r.test).length, list.filter((r) => r.test).length];
      return [data.environment, ...tests(data.subscriptions), ...tests(data.payments), data.billing?.length];
    };
    assert.deepEqual(await history(''), ['live', 3, 0, 3, 0, undefined]);
    assert.deepEqual(await history('?environment=live'), ['live', 3, 0, 3, 0, undefined]);
    assert.deepEqual(await history('?environment=test'), ['test', 0, 25, 0, 25, undefined]);
    const { tokenVersion } = await prisma.user.findUnique({ where: { id: owner.id } });
    await withoutSite(async () => {
      assert.deepEqual(await history('', bearer(owner.id, tokenVersion)), [undefined, 3, 25, 3, 25, 28], 'the legacy app sees both without an admin site');
    });
    assert.equal((await send('GET', `/users/${buyer.id}?environment=prod`, s)).status, 400);
  });

  await t.test('settings name what is set without showing any secret', async () => {
    const r = await send('GET', '/settings', await open('owner'));
    assert.equal(r.data.integrations.find((i) => i.id === 'email').on, true);
    assert.equal(r.data.admins.find((a) => a.email === mail('missing')).account, 'missing');
    assert.doesNotMatch(r.text, /re_very_secret|jwt/i);
  });

  await t.test('a public admin site requires Access even if ADMIN_REQUIRE_ACCESS is unset', async () => {
    const { tokenVersion } = await prisma.user.findUnique({ where: { id: owner.id } });
    const { headers } = bearer(owner.id, tokenVersion);
    assert.equal((await send('GET', '/users', { headers })).status, 401);
    assert.equal((await send('GET', '/users', await open('owner'))).status, 200);
    const priorOrigin = process.env.ADMIN_WEB_ORIGIN;
    delete process.env.ADMIN_WEB_ORIGIN;
    assert.equal((await send('GET', '/users', { headers })).status, 200, 'legacy panel without a configured admin site');
    process.env.ADMIN_REQUIRE_ACCESS = 'true';
    assert.equal((await send('GET', '/users', { headers })).status, 401);
    delete process.env.ADMIN_REQUIRE_ACCESS;
    process.env.ADMIN_WEB_ORIGIN = priorOrigin;
    process.env.CF_ACCESS_AUD = '';
    assert.equal((await send('GET', '/users', { headers })).status, 401, 'incomplete Access config does not restore bearer access');
    process.env.CF_ACCESS_AUD = AUD;
  });

  await t.test('incomplete setup and a misplaced development login fail closed', async () => {
    const attempt = async (values, headers = {}) => {
      const saved = { ...process.env };
      Object.assign(process.env, values);
      // X-Forwarded-For is what a proxy adds. Only the last case comes straight from this machine.
      const r = await realFetch(`${base}/session`, { method: 'POST', headers: { Origin: process.env.ADMIN_WEB_ORIGIN, ...headers } });
      for (const key of Object.keys(values)) if (key in saved) process.env[key] = saved[key]; else delete process.env[key];
      return r.status;
    };
    assert.equal(await attempt({ CF_ACCESS_AUD: '' }), 503);
    assert.equal(await attempt({ CF_ACCESS_TEAM_DOMAIN: 'evil.example.com' }), 503);
    const dev = { ADMIN_DEV_EMAIL: mail('owner') };
    const local = { ...dev, ADMIN_WEB_ORIGIN: 'http://localhost:5174', NODE_ENV: 'development' };
    assert.equal(await attempt(dev), 401, 'ignored for a public origin');
    assert.equal(await attempt({ ...local, VERCEL: '1' }), 401);
    assert.equal(await attempt({ ...local, NODE_ENV: 'production' }), 401);
    assert.equal(await attempt({ ...local, NODE_ENV: '' }), 401);
    assert.equal(await attempt(local, { 'X-Forwarded-For': '203.0.113.9' }), 401, 'a tunnel or reverse proxy');
    assert.equal(await attempt(local), 201);
  });
});
