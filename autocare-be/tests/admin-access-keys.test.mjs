// Cloudflare Access keys: shared downloads, limits, backoff and rotation. No network, no database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const AUD = 'a'.repeat(64);
Object.assign(process.env, { JWT_SECRET: randomBytes(48).toString('hex'), NODE_ENV: 'test', ADMIN_WEB_ORIGIN: 'https://admin.example.test', CF_ACCESS_AUD: AUD });
for (const name of ['VERCEL', 'VERCEL_ENV', 'ADMIN_DEV_EMAIL']) delete process.env[name];
const jwt = require('jsonwebtoken');
const { accessEmail, adminWebConfig } = require('../dist/admin/access.js');
const { AccessKeysUnavailable } = require('../dist/admin/accessKeys.js');

const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const [oldKey, newKey, stranger] = [pair(), pair(), pair()];
const jwk = (key, kid) => ({ ...key.publicKey.export({ format: 'jwk' }), kid });
let answer;
let downloads = 0;
let signal;
globalThis.fetch = async (url, init) => { downloads++; signal = init.signal; assert.match(String(url), /\/cdn-cgi\/access\/certs$/); return answer(); };
const serve = (...keys) => { answer = async () => Response.json({ keys }); };
const down = () => { answer = async () => { throw new TypeError('fetch failed'); }; };

let teams = 0;
/** Each case has its own team, and so an empty cache. */
function setup(t) {
  process.env.CF_ACCESS_TEAM_DOMAIN = `team${++teams}.cloudflareaccess.com`;
  downloads = 0;
  t.mock.method(console, 'error', () => {});
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const config = adminWebConfig();
  const token = (key = oldKey, kid = 'old', options = {}) =>
    jwt.sign({ email: 'Owner@example.test' }, key.privateKey, { algorithm: 'RS256', keyid: kid, issuer: config.issuer, audience: [AUD], expiresIn: '12h', ...options });
  const check = (value) => accessEmail({ get: () => value, socket: {}, headers: {} }, config);
  return { config, token, check, wait: (seconds) => t.mock.timers.tick(seconds * 1000) };
}

test('many requests at once share one download', async (t) => {
  const { token, check } = setup(t);
  serve(jwk(oldKey, 'old'));
  const results = await Promise.all(Array.from({ length: 50 }, () => check(token())));
  assert.deepEqual([...new Set(results)], ['owner@example.test']);
  assert.equal(downloads, 1);
  assert.ok(signal instanceof AbortSignal, 'the download has a time limit');
});

test('forged, expired, early, misaddressed and wrongly signed tokens are refused, also side by side', async (t) => {
  const { config, token, check } = setup(t);
  serve(jwk(oldKey, 'old'));
  const bad = [
    token(stranger), token(oldKey, 'old', { expiresIn: -1 }), token(oldKey, 'old', { notBefore: '1h' }), token(oldKey, 'old', { audience: ['b'.repeat(64)] }),
    token(oldKey, 'old', { issuer: 'https://other.cloudflareaccess.com' }), token(oldKey, 'old', { algorithm: 'RS512' }),
    jwt.sign({ email: 'owner@example.test' }, 'secret', { keyid: 'old', issuer: config.issuer, audience: AUD, expiresIn: 60 }),
    jwt.sign({ email: 'owner@example.test' }, oldKey.privateKey, { algorithm: 'RS256', keyid: 'old', issuer: config.issuer, audience: AUD }), // no expiry
    'x.y.z', undefined,
  ];
  const results = await Promise.all([...bad, token()].map(check));
  assert.deepEqual(results, [...bad.map(() => null), 'owner@example.test']);
  assert.equal(downloads, 1);
});

test('invented key IDs cannot cause more than one download per pause, nor block real admins', async (t) => {
  const { token, check, wait } = setup(t);
  serve(jwk(oldKey, 'old'));
  await check(token());
  for (let i = 0; i < 30; i++) assert.equal(await check(token(stranger, `made-up-${i}`)), null);
  assert.equal(downloads, 1);
  wait(31);
  await Promise.all(Array.from({ length: 30 }, (_, i) => check(token(stranger, `again-${i}`))));
  assert.equal(downloads, 2);
  assert.equal(await check(token()), 'owner@example.test');
});

test('a new key is picked up, and the old one works while Cloudflare still lists it', async (t) => {
  const { token, check, wait } = setup(t);
  serve(jwk(oldKey, 'old'));
  await check(token());
  serve(jwk(oldKey, 'old'), jwk(newKey, 'new'));
  wait(31);
  assert.equal(await check(token(newKey, 'new')), 'owner@example.test');
  assert.equal(await check(token()), 'owner@example.test');
  assert.equal(downloads, 2);
  serve(jwk(newKey, 'new'));
  wait(3601);
  assert.equal(await check(token()), null, 'a withdrawn key stops working at the next hourly download');
});

test('failures back off, known keys bridge an outage for a day, and recovery is automatic', async (t) => {
  const { token, check, wait } = setup(t);
  down();
  await assert.rejects(check(token()), AccessKeysUnavailable);
  for (let i = 0; i < 20; i++) await assert.rejects(check(token()), AccessKeysUnavailable);
  assert.equal(downloads, 1, 'no new attempt during the pause');
  wait(3);
  await assert.rejects(check(token()), AccessKeysUnavailable);
  wait(3);
  await assert.rejects(check(token()), AccessKeysUnavailable);
  assert.equal(downloads, 2, 'the pause grows');
  serve(jwk(oldKey, 'old'));
  wait(3);
  assert.equal(await check(token()), 'owner@example.test');

  down();
  wait(2 * 3600);
  assert.equal(await check(token()), 'owner@example.test');
  assert.equal(await check(token(stranger)), null, 'signatures are still checked');
  answer = async () => Response.json({ keys: [] });
  wait(120);
  assert.equal(await check(token()), 'owner@example.test', 'an empty answer does not erase known keys');
  wait(23 * 3600);
  await assert.rejects(check(token(oldKey, 'old')), AccessKeysUnavailable);
});

test('development sign-in needs an explicit local setup and a direct local request', async (t) => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  const dev = (env, request = {}) => {
    process.env = { ...saved, ADMIN_WEB_ORIGIN: 'http://localhost:5174', ADMIN_DEV_EMAIL: 'owner@example.test', NODE_ENV: 'development', CF_ACCESS_TEAM_DOMAIN: '', CF_ACCESS_AUD: '', ...env };
    for (const [name, value] of Object.entries(process.env)) if (value === 'undefined') delete process.env[name];
    const config = adminWebConfig();
    const headers = { host: 'localhost:4000', ...request.headers };
    return config && accessEmail({ get: (name) => headers[name], socket: { remoteAddress: request.address ?? '127.0.0.1' }, headers }, config);
  };
  assert.equal(await dev({}), 'owner@example.test');
  for (const env of [{ NODE_ENV: undefined }, { NODE_ENV: '' }, { NODE_ENV: 'production' }, { NODE_ENV: 'test' }, { VERCEL: '1' }, { VERCEL_ENV: 'development' }, { ADMIN_WEB_ORIGIN: 'https://admin.riyalog.com' }]) {
    assert.equal(await dev(env), null, JSON.stringify(env));
  }
  assert.equal(await dev({}, { address: '192.168.1.5' }), null);
  assert.equal(await dev({}, { headers: { host: 'admin.riyalog.com' } }), null);
  for (const name of ['x-forwarded-for', 'x-forwarded-host', 'forwarded', 'via', 'x-real-ip', 'cf-connecting-ip']) {
    assert.equal(await dev({}, { headers: { [name]: '127.0.0.1' } }), null, name);
  }
});
