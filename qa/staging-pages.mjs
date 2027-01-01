import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = 'https://stag.riyalog.com';
assert.ok(process.env.RIYALOG_STAGING_STATE, 'Set RIYALOG_STAGING_STATE to a saved Access sign-in, see README.md');
const cookies = JSON.parse(readFileSync(process.env.RIYALOG_STAGING_STATE, 'utf8')).cookies;
const access = cookies.find(({ name, domain }) => name === 'CF_Authorization' && domain.replace(/^\./, '') === 'stag.riyalog.com');
assert.ok(access, 'The saved sign-in has no Access cookie for stag.riyalog.com');
const headers = { Cookie: `CF_Authorization=${access.value}` };
for (const lang of ['en', 'si', 'ta']) {
  await Promise.all(['', '/plans', '/privacy', '/contact', '/legal', '/terms', '/refunds'].map(async path => {
    const url = base + '/' + lang + path;
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    assert.equal(new URL(response.url).origin, base);
    assert.equal(response.status, 200, url);
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/, url);
    const html = await response.text();
    assert.match(html, /<h1[ >]/i, url);
    assert.ok(html.includes('/' + lang + '/refunds'), url);
    if (path === '/privacy') assert.match(html, /PayHere Sandbox/);
    if (path === '/refunds') assert.match(html, /mailto:support@riyalog.com/);
    console.log('OK', url);
  }));
}
const missing = await fetch(base + '/qa-missing-route', { headers, redirect: 'manual' });
assert.equal(missing.status, 404);
