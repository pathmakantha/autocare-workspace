import assert from 'node:assert/strict';
import test from 'node:test';
import { cloudflareTraffic } from '../src/admin/cloudflare.ts';

test('Cloudflare analytics separates unavailable data from genuine zero traffic', async (t) => {
  t.mock.method(globalThis, 'fetch', () => Promise.resolve(new Response('{}')));
  const originalZone = process.env.CLOUDFLARE_ZONE_ID;
  const originalToken = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  try {
    delete process.env.CLOUDFLARE_ZONE_ID;
    delete process.env.CLOUDFLARE_ANALYTICS_TOKEN;
    assert.equal(await cloudflareTraffic(), null);
    process.env.CLOUDFLARE_ANALYTICS_TOKEN = 'test-token';
    process.env.CLOUDFLARE_ZONE_ID = 'not-a-zone';
    await assert.rejects(cloudflareTraffic(), /zone ID/);
    assert.equal(globalThis.fetch.mock.callCount(), 0);
    process.env.CLOUDFLARE_ZONE_ID = 'a'.repeat(32);
    globalThis.fetch.mock.mockImplementation(() => Promise.resolve(Response.json({ errors: [{ message: 'Zone not found: sample upstream detail' }] })));
    await assert.rejects(cloudflareTraffic(), (err) => /zone ID/.test(err.message) && !err.message.includes('upstream detail'));
    globalThis.fetch.mock.mockImplementation(() => Promise.resolve(Response.json({ data: { viewer: { zones: [] } } })));
    await assert.rejects(cloudflareTraffic(), /zone ID/);
    globalThis.fetch.mock.mockImplementation(() => Promise.resolve(Response.json({ data: { viewer: { zones: [{ httpRequests1dGroups: [] }] } } })));
    await assert.rejects(cloudflareTraffic(), /no daily data/);
    globalThis.fetch.mock.mockImplementation(() => Promise.resolve(Response.json({ data: { viewer: { zones: [{ httpRequests1dGroups: [{ dimensions: { date: '2026-12-14' }, sum: { requests: 0, pageViews: 0, countryMap: [] }, uniq: { uniques: 0 } }] }] } } })));
    assert.deepEqual(await cloudflareTraffic(), { days: [{ date: '2026-12-14', pageViews: 0, requests: 0, visitors: 0 }], topCountries: [] });
  } finally {
    if (originalZone === undefined) delete process.env.CLOUDFLARE_ZONE_ID;
    else process.env.CLOUDFLARE_ZONE_ID = originalZone;
    if (originalToken === undefined) delete process.env.CLOUDFLARE_ANALYTICS_TOKEN;
    else process.env.CLOUDFLARE_ANALYTICS_TOKEN = originalToken;
  }
});
