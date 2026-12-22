const assert = require('node:assert/strict');
const test = require('node:test');
const { vehicleInvitationEmail } = require('../dist/utils/vehicleInvitationEmail');

for (const [label, project, origin, expected] of [
  ['the staging Vercel project', 'riyalog-staging-api.vercel.app', '', 'https://stag.riyalog.com'],
  ['an explicitly configured QA site', 'riyalog-staging-api.vercel.app', 'https://qa.example.test/', 'https://qa.example.test'],
  ['the public default', '', '', 'https://riyalog.com'],
]) {
  test(`the invitation links to ${label} in text and HTML`, (t) => {
    t.mock.property(process, 'env', { ...process.env });
    process.env.VERCEL_PROJECT_PRODUCTION_URL = project;
    process.env.RIYALOG_WEB_ORIGIN = origin;
    const { text, html } = vehicleInvitationEmail('fixture-code');
    assert.ok(text.includes(`Open ${expected}/vehicles and sign in`));
    assert.ok(html.includes(`href="${expected}/vehicles"`));
    for (const body of [text, html]) {
      assert.ok(body.includes('fixture-code'));
      assert.ok(body.includes('7 days'));
    }
  });
}
