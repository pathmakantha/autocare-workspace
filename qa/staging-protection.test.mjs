// The staging Worker passes /api/* to one fixed API, and the staging build can only call itself.
// How the API checks the token is tested in autocare-be/tests/staging-access.test.mjs.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../autocare-fe/cloudflare/worker.js';

const repo = fileURLToPath(new URL('..', import.meta.url));
const API = 'https://riyalog-staging-api.vercel.app';
const TOKEN = { 'Cf-Access-Jwt-Assertion': 'access.token.value' };
const SESSION = 'Bearer aaa.bbb.ccc';
const LIMIT = Math.ceil((8 * 1024 * 1024 * 4) / 3) + 64 * 1024;

let sent;
let answer;
globalThis.fetch = async (url, init) => { sent = { url: String(url), ...init, headers: new Headers(init.headers) }; return answer(init); };
test.beforeEach(() => { sent = null; answer = () => Response.json({ ok: true }); });

function visit(path, { host = 'stag.riyalog.com', mode = 'staging', country, ...init } = {}) {
  const request = new Request(`https://${host}${path}`, { ...init, ...(init.body ? { duplex: 'half' } : {}) });
  if (country) Object.defineProperty(request, 'cf', { value: { country } });
  return worker.fetch(request, { DEPLOYMENT_ENV: mode, ASSETS: { fetch: async () => new Response('missing', { status: 404 }) } });
}
const isPrivate = (response) => assert.equal(response.headers.get('cache-control'), 'private, no-store');

test('without an Access token nothing reaches the API', async () => {
  for (const headers of [{}, { Authorization: SESSION }, { Cookie: 'CF_Authorization=x' }, { 'X-RiyaLog-Staging-Access-Token': 'x' }, { 'Cf-Access-Authenticated-User-Email': 'x@example.test' }]) {
    const response = await visit('/api/vehicles', { headers });
    assert.deepEqual([response.status, (await response.json()).code, sent], [403, 'access_required', null]);
    isPrivate(response);
  }
});

test('only the needed headers are passed on, and spoofed ones are replaced or dropped', async () => {
  await visit('/api/vehicles?sort=a%20b&next=https://evil.test', { country: 'LK', headers: {
    ...TOKEN, Authorization: SESSION, 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Language': 'si',
    Cookie: 'CF_Authorization=secret; other=1', Origin: 'https://evil.test', Referer: 'https://evil.test/', Host: 'evil.test',
    'X-RiyaLog-Staging-Access-Token': 'spoofed', 'X-RiyaLog-Staging-Country': 'US', 'X-RiyaLog-Access-Token': 'spoofed', 'X-CSRF-Token': 'x',
    'Cf-Access-Authenticated-User-Email': 'spoofed', 'CF-Access-Client-Id': 'x', 'CF-Access-Client-Secret': 'x', 'Proxy-Authorization': 'Basic x',
    'X-Forwarded-For': '1.2.3.4', 'X-Forwarded-Host': 'evil.test', Forwarded: 'host=evil.test', 'X-Real-IP': '1.2.3.4', 'X-Vercel-IP-Country': 'US', 'X-Vercel-Protection-Bypass': 'x',
  } });
  assert.equal(sent.url, `${API}/api/vehicles?sort=a%20b&next=https://evil.test`);
  assert.deepEqual(Object.fromEntries(sent.headers), {
    accept: 'application/json', 'accept-language': 'si', authorization: SESSION, 'content-type': 'application/json',
    'x-riyalog-staging-access-token': 'access.token.value', 'x-riyalog-staging-country': 'LK',
  });
  for (const value of ['Basic dXNlcjpwYXNz', 'Bearer cron-secret', 'Bearer a.b.c, Basic x']) {
    await visit('/api/vehicles', { headers: { ...TOKEN, Authorization: value } });
    assert.equal(sent.headers.get('authorization'), null, value);
  }
});

test('the address of the API cannot be changed by a request', async () => {
  for (const path of ['/api//evil.test/x', '/api/@evil.test', '/api/%2F%2Fevil.test', '/api/https://evil.test/', '/api/\\\\evil.test', '/api/x?url=//evil.test#//evil.test']) {
    await visit(path, { headers: TOKEN });
    assert.equal(new URL(sent.url).origin, API, path);
    assert.ok(new URL(sent.url).pathname.startsWith('/api/'), path);
  }
  sent = null;
  for (const path of ['/apix/vehicles', '/api/../health', '/api/%2e%2e/health', '/API/vehicles']) {
    assert.equal((await visit(path, { headers: TOKEN })).status, 404, path);
  }
  assert.equal(sent, null);
});

test('methods and bodies arrive unchanged, and unexpected methods stop here', async () => {
  const body = JSON.stringify({ note: 'සිංහල', data: 'x'.repeat(300_000) });
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await visit('/api/vehicles/1/documents', { method, body, headers: { ...TOKEN, 'Content-Type': 'application/json' } });
    assert.deepEqual([sent.method, new TextDecoder().decode(sent.body), sent.redirect], [method, body, 'manual']);
  }
  await visit('/api/billing/dodo', { method: 'DELETE', headers: TOKEN });
  assert.equal(sent.body, undefined);
  await visit('/api/vehicles', { method: 'HEAD', headers: TOKEN });
  assert.equal(sent.method, 'HEAD');
  sent = null;
  for (const method of ['OPTIONS', 'PROPFIND', 'PURGE']) assert.equal((await visit('/api/vehicles', { method, headers: TOKEN })).status, 405, method);
  assert.equal(sent, null);
});

test('uploads are limited by the bytes that arrive, not by what the client claims', async () => {
  const stream = (total) => {
    const seen = { sent: 0 };
    return [seen, new ReadableStream({ pull(controller) {
      const size = Math.min(1024 * 1024, total - seen.sent);
      if (!size) return controller.close();
      seen.sent += size;
      controller.enqueue(new Uint8Array(size));
    } }, { highWaterMark: 0 })];
  };
  const post = (body, headers) => visit('/api/vehicles/1/documents', { method: 'POST', body, headers: { ...TOKEN, ...headers } });
  assert.equal((await post(stream(LIMIT)[1])).status, 200);
  assert.equal(sent.body.byteLength, LIMIT);
  sent = null;
  const [seen, large] = stream(LIMIT * 5);
  assert.equal((await post(large, { 'Content-Length': '10' })).status, 413);
  assert.ok(seen.sent <= LIMIT + 2 * 1024 * 1024, 'stops reading');
  assert.equal((await post(stream(10)[1], { 'Content-Length': String(LIMIT + 1) })).status, 413);
  assert.equal((await post(new ReadableStream({ pull(controller) { controller.error(new Error('lost')); } }))).status, 400);
  assert.equal(sent, null);
});

test('answers are private, and failures, redirects and cookies do not leak through', async () => {
  answer = () => new Response('{"a":1}', { status: 201, headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600', 'Set-Cookie': 'a=1', 'Access-Control-Allow-Origin': '*', Server: 'Vercel', 'X-Vercel-Id': 'x', RateLimit: 'limit=300', 'Retry-After': '5',
  } });
  const ok = await visit('/api/vehicles', { method: 'POST', body: '{}', headers: TOKEN });
  assert.deepEqual([ok.status, await ok.text(), ok.headers.get('ratelimit'), ok.headers.get('retry-after')], [201, '{"a":1}', 'limit=300', '5']);
  for (const name of ['set-cookie', 'access-control-allow-origin', 'server', 'x-vercel-id']) assert.equal(ok.headers.get(name), null, name);
  assert.match(ok.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(ok.headers.get('x-robots-tag'), /noindex/);
  isPrivate(ok);

  answer = () => new Response(null, { status: 204 });
  assert.equal((await visit('/api/vehicles/1', { method: 'DELETE', headers: TOKEN })).status, 204);
  answer = () => new Response(null, { status: 302, headers: { Location: 'https://evil.test' } });
  const redirect = await visit('/api/vehicles', { headers: TOKEN });
  assert.deepEqual([redirect.status, redirect.headers.get('location')], [502, null]);
  answer = () => { throw new TypeError('down'); };
  assert.equal((await visit('/api/vehicles', { headers: TOKEN })).status, 502);
  answer = (init) => { assert.ok(init.signal instanceof AbortSignal); throw new DOMException('slow', 'TimeoutError'); };
  const slow = await visit('/api/vehicles', { headers: TOKEN });
  assert.equal(slow.status, 504);
  isPrivate(slow);
});

test('production never passes API calls on, with or without staging headers', async () => {
  for (const [mode, host] of [['production', 'riyalog.com'], [undefined, 'riyalog.com'], ['production', 'stag.riyalog.com'], ['staging', 'riyalog.com']]) {
    for (const path of ['/api/vehicles', '/api/billing/dodo/webhook']) {
      const response = await visit(path, { mode, host, headers: TOKEN });
      assert.deepEqual([response.status, await response.text(), response.headers.get('cache-control')], [404, 'missing', null], `${mode} ${host}`);
    }
  }
  assert.equal(sent, null);
});

const temp = mkdtempSync(join(tmpdir(), 'riyalog-staging-build-'));
after(() => rmSync(temp, { recursive: true, force: true }));
mkdirSync(join(temp, 'scripts'));
mkdirSync(join(temp, 'cloudflare'));
copyFileSync(join(repo, 'autocare-fe/scripts/deploy-web-cloudflare.sh'), join(temp, 'scripts/deploy-web-cloudflare.sh'));
writeFileSync(join(temp, 'cloudflare/_headers'), '');
// Stands in for the build: an output with the API addresses it was given, plus whatever a test adds.
writeFileSync(join(temp, 'scripts/deploy-web.sh'), `#!/usr/bin/env bash
mkdir -p "$1/_expo/static/js/web"
echo "$EXPO_PUBLIC_API_URL $NEXT_PUBLIC_CONTACT_API_URL $EXTRA" | tee "$1/_expo/static/js/web/app.js" > built.txt
`, { mode: 0o755 });
function release(target, vars = {}) {
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, WRANGLER: 'echo deployed', ...vars };
  rmSync(join(temp, 'built.txt'), { force: true });
  const { status, stdout, stderr } = spawnSync('bash', [join(temp, 'scripts/deploy-web-cloudflare.sh'), target], { env, encoding: 'utf8' });
  let built = null;
  try { built = readFileSync(join(temp, 'built.txt'), 'utf8').trim(); } catch { /* Stopped before the build. */ }
  return { ok: status === 0, deployed: stdout.includes('deployed'), stderr, built };
}

test('a staging build calls only its own origin', () => {
  const own = 'https://stag.riyalog.com/api';
  for (const vars of [{}, { STAGING_API_URL: '' }, { STAGING_API_URL: own, EXPO_PUBLIC_API_URL: own }]) {
    const result = release('--staging', vars);
    assert.deepEqual([result.ok, result.deployed, result.built], [true, true, `${own} ${own}`], result.stderr);
  }
  for (const name of ['STAGING_API_URL', 'STAGING_CONTACT_API_URL', 'EXPO_PUBLIC_API_URL', 'NEXT_PUBLIC_CONTACT_API_URL']) {
    for (const value of [`${API}/api`, 'https://autocare-be.vercel.app/api', 'https://riyalog.com/api', 'http://stag.riyalog.com/api', `${own}/`, 'https://stag.riyalog.com.evil.test/api']) {
      const result = release('--staging', { [name]: value });
      assert.deepEqual([result.ok, result.built], [false, null], `${name}=${value}`);
      assert.match(result.stderr, new RegExp(name));
    }
  }
  for (const EXTRA of ['https://autocare-be.vercel.app/api', `${API}/api`, 'https://riyalog.com/api', '-----BEGIN PRIVATE KEY-----', 'whsec_x', 'postgresql://x']) {
    const result = release('--staging', { EXTRA });
    assert.deepEqual([result.ok, result.deployed], [false, false], EXTRA);
  }
});

test('production builds keep the API address they are given', () => {
  const production = 'https://autocare-be.vercel.app/api';
  assert.equal(release('--build-only', { EXPO_PUBLIC_API_URL: production, STAGING_API_URL: `${API}/api` }).built, production);
  const workflow = readFileSync(join(repo, '.github/workflows/riyalog.yml'), 'utf8');
  assert.ok(workflow.includes(`EXPO_PUBLIC_API_URL: \${{ github.ref_name == 'staging' && 'https://stag.riyalog.com/api' || '${production}' }}`));
  const staging = readFileSync(join(repo, 'autocare-fe/cloudflare/wrangler.staging.jsonc'), 'utf8');
  assert.match(staging, /"workers_dev": false/);
  assert.match(staging, /"preview_urls": false/);
});
