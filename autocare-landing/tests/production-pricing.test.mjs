// What a production release of the website would show, using the flags the release really sets.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { annualBilledMonths, formatAmount, PLAN_PRICES } from '../src/lib/planPrices.ts';

const landing = fileURLToPath(new URL('..', import.meta.url));
const repo = join(landing, '..');
const read = (path) => readFileSync(join(repo, path), 'utf8');

const temp = mkdtempSync(join(tmpdir(), 'riyalog-pricing-'));
after(() => rmSync(temp, { recursive: true, force: true }));

/** Runs the real release script with its build step replaced by one that records the website flags. */
function releaseFlags(checkout) {
  mkdirSync(join(temp, 'scripts'), { recursive: true });
  mkdirSync(join(temp, 'cloudflare'), { recursive: true });
  copyFileSync(join(repo, 'autocare-fe/scripts/deploy-web-cloudflare.sh'), join(temp, 'scripts/deploy-web-cloudflare.sh'));
  writeFileSync(join(temp, 'cloudflare/_headers'), '');
  writeFileSync(join(temp, 'scripts/deploy-web.sh'), '#!/usr/bin/env bash\nmkdir -p "$1"\nenv | grep "^NEXT_PUBLIC_" > flags.txt\n', { mode: 0o755 });
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('NEXT_PUBLIC_')));
  if (checkout !== undefined) env.NEXT_PUBLIC_CHECKOUT_ENABLED = checkout;
  execFileSync('bash', [join(temp, 'scripts/deploy-web-cloudflare.sh'), '--build-only'], { env, stdio: 'pipe' });
  return Object.fromEntries(readFileSync(join(temp, 'flags.txt'), 'utf8').trim().split('\n').map((line) => {
    const at = line.indexOf('=');
    return [line.slice(0, at), line.slice(at + 1)];
  }));
}

test('staging checkout follows its environment while production checkout stays off', () => {
  const workflow = read('.github/workflows/riyalog.yml');
  assert.match(workflow, /\n    environment: \$\{\{ github\.ref_name \}\}\n/);
  const lines = workflow.split('\n').filter((line) => /^\s*(?:NEXT_PUBLIC|EXPO_PUBLIC)_CHECKOUT_ENABLED:/.test(line)).map((line) => line.trim());
  assert.deepEqual(lines, [
    "NEXT_PUBLIC_CHECKOUT_ENABLED: ${{ github.ref_name == 'prod' && '0' || (vars.NEXT_PUBLIC_CHECKOUT_ENABLED == '1' && '1' || '0') }}",
    "EXPO_PUBLIC_CHECKOUT_ENABLED: ${{ github.ref_name == 'prod' && '0' || (vars.NEXT_PUBLIC_CHECKOUT_ENABLED == '1' && '1' || '0') }}",
  ]);
});

test('the production release shows every plan and never turns checkout on itself', () => {
  assert.equal(releaseFlags().NEXT_PUBLIC_PLANS_PREVIEW, '1');
  assert.equal(releaseFlags().NEXT_PUBLIC_CHECKOUT_ENABLED, undefined);
  assert.equal(releaseFlags('0').NEXT_PUBLIC_CHECKOUT_ENABLED, '0');
  assert.equal(releaseFlags('1').NEXT_PUBLIC_CHECKOUT_ENABLED, '1');
});

test('agreed prices in both currencies', () => {
  const shown = Object.entries(PLAN_PRICES).flatMap(([currency, plans]) => Object.values(plans).map((month) =>
    [currency, formatAmount(currency, month), formatAmount(currency, month * annualBilledMonths)].join(' ')));
  assert.deepEqual(shown, ['LKR 590 5,900', 'LKR 1,290 12,900', 'USD 2.99 29.90', 'USD 5.99 59.90']);
});

function build(checkout) {
  execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
    cwd: landing, stdio: 'pipe',
    env: { ...process.env, ...releaseFlags(checkout), NEXT_PUBLIC_APP_URL: '', NEXT_TELEMETRY_DISABLED: '1' },
  });
}
/** Visible text of each plan card, in page order. */
function cards(page) {
  const html = readFileSync(join(landing, 'out', page), 'utf8');
  return [...html.matchAll(/<article class="(pricing-plan[^"]*)">(.*?)<\/article>/gs)].map(([, className, body]) => ({
    className, html: body, text: body.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  }));
}
const pages = ['en.html', 'si.html', 'ta.html', 'en/plans.html', 'si/plans.html', 'ta/plans.html'];
const popular = { en: 'Most popular', si: 'වඩාත් ජනප්‍රිය', ta: 'மிகவும் பிரபலமானது' };

test('production build without checkout: all plans, Home popular, monthly first, no old prices', () => {
  build(undefined);
  for (const page of pages) {
    const [free, home, plus, business, ...rest] = cards(page);
    assert.equal(rest.length, 0, page);
    assert.match(free.text, /LKR 0 /, page);
    assert.match(home.className, /pricing-pro/, page);
    assert.ok(home.text.startsWith(popular[page.slice(0, 2)]), page);
    assert.match(home.text, /RiyaLog Home .*LKR 590 .*LKR 5,900 .*LKR 1,180/, page);
    assert.match(plus.text, /RiyaLog Home Plus .*LKR 1,290 .*LKR 12,900 .*LKR 2,580/, page);
    for (const card of [home, plus]) assert.match(card.html, /<div><p.*?LKR.*?(590|1,290)<.*?<div hidden="">.*?LKR.*?(5,900|12,900)</s, `${page}: monthly is selected`);
    assert.match(business.text, /RiyaLog Business/, page);
    assert.doesNotMatch(business.text, /LKR|USD/, page);
  }
  for (const card of cards('en/plans.html').slice(1, 3)) {
    assert.match(card.text, /Upcoming pricing/);
    assert.doesNotMatch(card.html, /<a /, 'no way to buy while checkout is off');
  }
  assert.match(cards('en/plans.html')[3].text, /Custom pricing for your fleet Request a price →$/);

  const out = join(landing, 'out');
  for (const file of readdirSync(out, { recursive: true }).filter((name) => /\.(html|txt|js)$/.test(name))) {
    assert.doesNotMatch(readFileSync(join(out, file), 'utf8'), /(?:LKR|රු\.|ரூ\.)\s*(?:390|990|3,900|9,900)\b/, file);
  }
});

test('production build with checkout switched on in the environment sells both paid plans', () => {
  build('1');
  const [free, home, plus, business] = cards('en/plans.html');
  assert.match(free.text, /Start free/);
  assert.match(home.text, /Choose Home monthly/);
  assert.match(plus.text, /Choose Home Plus monthly/);
  assert.match(business.text, /Request a price →$/);
});
