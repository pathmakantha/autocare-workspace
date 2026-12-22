import assert from 'node:assert/strict';

const base = 'https://stag.riyalog.com';
for (const lang of ['en', 'si', 'ta']) {
  await Promise.all(['', '/plans', '/privacy', '/contact', '/legal', '/terms'].map(async path => {
    const url = base + '/' + lang + path;
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    assert.equal(new URL(response.url).origin, base);
    assert.equal(response.status, 200, url);
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/, url);
    assert.match(await response.text(), /<h1[ >]/i, url);
    console.log('OK', url);
  }));
}
const missing = await fetch(base + '/qa-missing-route', { redirect: 'manual' });
assert.equal(missing.status, 404);
