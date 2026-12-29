// Run after NEXT_PUBLIC_CLARITY_PROJECT_ID=mockstage1 npm run build.
// Requires QA's installed Playwright, and a local Chromium/Chrome.
// Every external request is intercepted; Clarity is represented by a local stub.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(new URL('../../qa/package.json', import.meta.url))('playwright');
const root = fileURLToPath(new URL('../out/', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  for (const candidate of [path, path.replace(/\/$/, '') + '.html', path + '/index.html']) {
    const file = resolve(root, '.' + candidate);
    if (!file.startsWith(root)) continue;
    try {
      const bytes = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
      return res.end(bytes);
    } catch {}
  }
  res.writeHead(404).end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: process.env.QA_CHROME || 'chrome', headless: true });
let requests = 0;
async function open(path, remembered, signal) {
  const context = await browser.newContext();
  await context.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith(origin + '/')) return route.continue();
    if (url === 'https://www.clarity.ms/tag/mockstage1') {
      requests++;
      return route.fulfill({ contentType: 'text/javascript', body: 'window.__clarityCalls=window.clarity.q||[]; window.clarity=(...args)=>window.__clarityCalls.push(args);' });
    }
    return route.abort();
  });
  if (remembered || signal) await context.addInitScript(({ remembered, signal }) => {
    if (remembered) localStorage.setItem('riyalog:clarity-consent:v1', remembered);
    if (signal) Object.defineProperty(navigator, signal, { value: signal === 'doNotTrack' ? '1' : true, configurable: true });
  }, { remembered, signal });
  const page = await context.newPage();
  await page.goto(origin + path);
  await page.waitForTimeout(400);
  return { context, page };
}
try {
  let { context, page } = await open('/en');
  assert.equal(requests, 0, 'No tag before consent');
  await page.getByRole('button', { name: 'Allow analytics' }).click();
  await page.waitForFunction(() => Array.isArray(window.__clarityCalls));
  assert.equal(requests, 1, 'One mock tag after consent');
  assert.ok(await page.evaluate(() => document.body.getAttribute('data-clarity-mask') === 'true'));
  assert.ok(await page.evaluate(() => window.__clarityCalls.some(([name, value]) => name === 'consentv2' && value.analytics_Storage === 'granted' && value.ad_Storage === 'denied')));
  await page.getByRole('button', { name: 'Turn off analytics' }).click();
  await page.waitForURL(origin + '/en');
  await page.waitForTimeout(600);
  assert.equal(requests, 1, 'Revoked recorder must not load again');
  await context.close();

  ({ context, page } = await open('/en'));
  await page.getByRole('button', { name: 'Decline' }).click();
  await page.waitForTimeout(250);
  assert.equal(requests, 1, 'Decline does not load tag');
  await context.close();
  for (const [path, signal] of [['/en/contact', null], ['/en?private=synthetic', null], ['/en#synthetic', null], ['/en', 'globalPrivacyControl'], ['/en', 'doNotTrack']]) {
    ({ context } = await open(path, 'allow', signal));
    assert.equal(requests, 1, 'Excluded path or privacy signal: ' + path + ' ' + signal);
    await context.close();
  }
  console.log('PASS: mock collector only after affirmative consent; decline, revoke, excluded URLs and GPC/DNT blocked');
} finally { await browser.close(); server.close(); }
