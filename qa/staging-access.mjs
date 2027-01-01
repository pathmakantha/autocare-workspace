// Run after a staging deployment. Uses no credentials and changes nothing: it checks that an
// anonymous visitor gets nothing but the Cloudflare Access sign-in, on the site and on the API.
// Prints statuses only. A signed-in check by both owners is still needed, see docs/STAGING_ACCESS.md.
const SITE = 'https://stag.riyalog.com';
const API = 'https://riyalog-staging-api.vercel.app';
const refusedByGate = async (r) => r.status === 403 && (await r.json().catch(() => ({}))).code === 'access_required';
const toAccess = async (r) => {
  const target = r.headers.get('location');
  return [302, 303].includes(r.status) && !!target && new URL(target, SITE).hostname.endsWith('.cloudflareaccess.com');
};
// These answer for themselves. An invalid request must be refused by them, or by the gate while they are not configured.
const refused = async (r) => [400, 401, 403].includes(r.status);

const checks = [
  ...['/', '/app', '/vehicles', '/profile/plan', '/si/plans', '/robots.txt', '/favicon.ico', '/_expo/static/js/web/x.js', '/_next/static/x.js', '/assets/x.png', '/api/vehicles', '/api/billing/prices']
    .map((path) => [SITE + path, {}, toAccess]),
  ...['/health', '/api/auth/me', '/api/vehicles', '/api/billing/prices', '/api/admin/users', '/api/records', '/api/expenses', '/api/wallet/status'].map((path) => [API + path, {}, refusedByGate]),
  [`${API}/api/vehicles`, { headers: { 'X-RiyaLog-Staging-Access-Token': 'x.y.z', 'Cf-Access-Jwt-Assertion': 'x.y.z', Origin: SITE } }, refusedByGate],
  [`${API}/api/auth/login`, { method: 'POST' }, refusedByGate],
  ...['dodo/webhook', 'payhere/sandbox/notify', 'lite/notify'].map((path) => [`${API}/api/billing/${path}`, { method: 'POST' }, refused]),
  [`${API}/api/jobs/reminder-emails`, {}, refused],
];

let failed = 0;
// One at a time: many connections at once fail on a slow network, which would look like an outage.
for (const [url, init, expected] of checks) {
  let ok = false;
  let status;
  try {
    const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    status = response.status;
    ok = await expected(response);
    if (!response.bodyUsed) await response.body?.cancel();
  } catch (error) { status = error.cause?.code ?? error.name; }
  if (!ok) failed++;
  console.log(ok ? 'OK  ' : 'FAIL', status, init.method ?? 'GET', url);
}
process.exit(failed ? 1 : 0);
