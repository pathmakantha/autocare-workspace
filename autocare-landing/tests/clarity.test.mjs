// Session recordings must stay off unless an environment names its own Clarity project.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'riyalog-clarity-'));
after(() => rmSync(temp, { recursive: true, force: true }));
mkdirSync(join(temp, 'scripts'));
mkdirSync(join(temp, 'cloudflare'));
copyFileSync(join(repo, 'autocare-fe/scripts/deploy-web-cloudflare.sh'), join(temp, 'scripts/deploy-web-cloudflare.sh'));
writeFileSync(join(temp, 'cloudflare/_headers'), '');
// Stands in for the build: records the flags and an output that names the API address.
writeFileSync(join(temp, 'scripts/deploy-web.sh'), `#!/usr/bin/env bash
mkdir -p "$1/_expo/static/js/web" && echo "$EXPO_PUBLIC_API_URL" > "$1/_expo/static/js/web/app.js"
echo "$NEXT_PUBLIC_CLARITY_PROJECT_ID/$EXPO_PUBLIC_CLARITY_PROJECT_ID" > flags.txt
`, { mode: 0o755 });

function ids(target, vars = {}) {
  const env = { ...process.env, WRANGLER: 'true' };
  for (const name of ['CLARITY_PROJECT_ID', 'STAGING_CLARITY_PROJECT_ID', 'STAGING_API_URL']) delete env[name];
  execFileSync('bash', [join(temp, 'scripts/deploy-web-cloudflare.sh'), target], { env: { ...env, ...vars }, stdio: 'pipe' });
  return readFileSync(join(temp, 'flags.txt'), 'utf8').trim();
}

test('recordings are off by default in production and staging builds', () => {
  assert.equal(ids('--build-only'), '/');
  assert.equal(ids('--staging'), '/');
});

test('each environment only uses its own project', () => {
  assert.equal(ids('--build-only', { STAGING_CLARITY_PROJECT_ID: 'stagproject' }), '/');
  assert.equal(ids('--staging', { CLARITY_PROJECT_ID: 'liveproject' }), '/');
  assert.equal(ids('--staging', { STAGING_CLARITY_PROJECT_ID: 'stagproject' }), 'stagproject/');
  assert.throws(() => ids('--staging', { STAGING_CLARITY_PROJECT_ID: 'zywu5tfhms' }));
  assert.throws(() => ids('--staging', { CLARITY_PROJECT_ID: 'same01', STAGING_CLARITY_PROJECT_ID: 'same01' }));
});
