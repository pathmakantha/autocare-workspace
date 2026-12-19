import test from 'node:test';
import assert from 'node:assert/strict';
import { attachmentPolicy } from '../autocare-be/src/utils/attachmentPolicy.ts';
import { currentAttachmentTier } from '../autocare-fe/src/domain/attachments.ts';
import worker from '../autocare-fe/cloudflare/worker.js';

const now = Date.UTC(2026, 11, 16);
const active = new Date(now + 1000);
for (const [label, proUntil, homePlusUntil, tier, limit] of [
  ['Free', null, null, 'free', 1],
  ['Home', active, null, 'home', 3],
  ['Home Plus', active, active, 'homePlus', 5],
  ['Plus without Home', null, active, 'homePlus', 5],
  ['Plus expires', active, new Date(now), 'home', 3],
  ['Home expires', new Date(now), null, 'free', 1],
]) {
  test(label + ' has matching API and web limits, Guest always has one slot', () => {
    const policy = JSON.parse(JSON.stringify(attachmentPolicy({ proUntil, homePlusUntil }, now)));
    assert.equal(policy.tier, tier);
    assert.equal(policy.limit, limit);
    assert.deepEqual(currentAttachmentTier(policy, proUntil?.toISOString(), false, now), { tier, limit });
    assert.deepEqual(currentAttachmentTier(policy, proUntil?.toISOString(), true, now), { tier: 'free', limit: 1 });
  });
}

function visit(path, staging = false) {
  return worker.fetch(new Request('https://example.invalid' + path), {
    DEPLOYMENT_ENV: staging ? 'staging' : 'production',
    ASSETS: { fetch: async req => ['/app', '/en/terms', '/si/terms', '/ta/terms'].includes(new URL(req.url).pathname)
      ? new Response('asset') : new Response('missing', { status: 404 }) },
  });
}

test('Cloudflare serves app deep links and genuine 404s', async () => {
  for (const path of ['/documents', '/documents/new/abc', '/profile/plan', '/vehicles/edit/123', '/service/new', '/reminders']) {
    assert.equal((await visit(path)).status, 200, path);
  }
  for (const path of ['/missing-page', '/api/unknown', '/assets/missing.png']) {
    assert.equal((await visit(path)).status, 404, path);
  }
});

test('draft Terms are staging-only and staging is not indexed', async () => {
  for (const lang of ['en', 'si', 'ta']) {
    const path = '/' + lang + '/terms';
    assert.equal((await visit(path)).status, 404);
    const preview = await visit(path, true);
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get('X-Robots-Tag'), /noindex/);
  }
  assert.match(await (await visit('/robots.txt', true)).text(), /Disallow: \//);
});
