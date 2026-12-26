import assert from 'node:assert/strict';

const base = 'https://stag.riyalog.com';
for (const lang of ['en', 'si', 'ta']) {
  await Promise.all(['', '/plans', '/privacy', '/contact', '/legal', '/terms', '/refunds'].map(async path => {
    const url = base + '/' + lang + path;
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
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
const missing = await fetch(base + '/qa-missing-route', { redirect: 'manual' });
assert.equal(missing.status, 404);
