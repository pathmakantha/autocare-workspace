import { STAGING_HOST, stagingApi } from './staging-api.js';

// Serve the static landing and Expo export, with the API staying on Vercel.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(self), geolocation=(), microphone=(), payment=(), usb=()',
  'Content-Security-Policy':
    "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk",
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};

const FUEL_PRICES_URL = 'https://api.ceypetco.gov.lk/api/admin/fuel-prices/active?limit=100';

// Keep this list aligned with Expo's linking config in src/navigation/AppNavigator.tsx.
const APP_PATHS = new Set([
  'app', 'home', 'scan', 'vehicles', 'vehicles/edit', 'service/new',
  'reminders', 'reminders/new', 'expenses', 'expenses/new', 'documents',
  'profile', 'profile/edit', 'profile/permissions', 'profile/plan', 'profile/privacy', 'profile/feedback',
  'emergency', 'notifications', 'help', 'admin', 'welcome', 'country', 'fuel-pass',
  'sign-in', 'forgot-password', 'verify-code', 'reset-password', 'set-password',
]);

function isAppPath(pathname) {
  const path = pathname.replace(/^\//, '').replace(/\/$/, '');
  return APP_PATHS.has(path) || /^(?:vehicles(?:\/edit)?|documents\/new|insurance-card)\/[^/]+$/.test(path);
}

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<title>Page not found · RiyaLog</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0b2239;color:#f4f7fa;font-family:system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:min(100%,35rem);border:1px solid #405773;border-radius:24px;background:#152234;padding:clamp(24px,7vw,56px)}
.brand{display:flex;align-items:center;gap:12px;font-weight:700;letter-spacing:.02em}
.mark{display:grid;place-items:center;width:2.3rem;height:2.3rem;background:#245eca;border-radius:11px;font-weight:800}
.code{color:#aec8f8;font-weight:700;margin:32px 0 8px}
h1{font-size:clamp(1.9rem,7vw,3rem);line-height:1.1;margin:0}
p{line-height:1.55;color:#d0dbe8}
a{display:inline-flex;align-items:center;min-height:44px;margin-top:14px;background:#2964d4;color:white;border-radius:10px;padding:0 16px;font-weight:700;text-decoration:none}
a:focus-visible{outline:3px solid #aec8f8;outline-offset:4px}
</style>
</head>
<body>
<main>
<div class="brand"><span class="mark" aria-hidden="true">R</span>RiyaLog</div>
<p class="code">404</p>
<h1>Page not found</h1>
<p>This link may have moved, or the address may have been mistyped.</p>
<a href="/">Back to RiyaLog home</a>
</main>
</body>
</html>`;

function withHeaders(response, extra = {}) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, ...extra })) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const staging = env.DEPLOYMENT_ENV === 'staging';
    const respond = (response, headers = {}) => withHeaders(response, {
      ...(staging ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      ...headers,
    });

    if (staging && url.pathname === '/robots.txt') {
      return respond(new Response('User-agent: *\nDisallow: /\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }));
    }

    // Both conditions, so that a wrong variable alone can never send another site's calls to staging.
    if (staging && url.hostname === STAGING_HOST && url.pathname.startsWith('/api/')) {
      const answer = await stagingApi(request, url);
      return respond(answer, {
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': answer.headers.get('content-security-policy') ?? "default-src 'none'; frame-ancestors 'none'",
      });
    }

    if (url.hostname === 'www.riyalog.com' || /^\/en\/?$/.test(url.pathname)) {
      if (url.hostname === 'www.riyalog.com') url.hostname = 'riyalog.com';
      if (/^\/en\/?$/.test(url.pathname)) url.pathname = '/';
      return respond(Response.redirect(url, 308));
    }

    const notFound = () => respond(new Response(request.method === 'HEAD' ? null : NOT_FOUND_HTML, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }), { 'Cache-Control': 'no-cache', 'X-Robots-Tag': staging ? 'noindex, nofollow' : 'noindex, follow' });

    // The localized terms are drafts; keep them unpublished in production.
    if (!staging && /^\/(?:en|si|ta)\/(?:terms|refunds)(?:[/.]|$)/.test(url.pathname)) {
      return ['GET', 'HEAD'].includes(request.method) ? notFound() : respond(new Response('Not found', { status: 404 }));
    }

    if (url.pathname === '/cpc/fuel-prices') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405 });
      }
      const upstream = await fetch(FUEL_PRICES_URL, {
        headers: { Accept: 'application/json' },
        cf: { cacheTtl: 600, cacheEverything: true },
      });
      return respond(upstream, { 'Cache-Control': 'public, max-age=600' });
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return respond(asset);
    if (!['GET', 'HEAD'].includes(request.method) || url.pathname.startsWith('/api/') ||
        url.pathname === '/api' || /^\/(?:_next|_expo|assets)(?:\/|$)/.test(url.pathname) ||
        /\.[a-z0-9]+$/i.test(url.pathname)) {
      return respond(asset);
    }

    if (!isAppPath(url.pathname)) return notFound();

    // App routes like /home or /vehicles/edit have no exported file.
    const shell = await env.ASSETS.fetch(new Request(new URL('/app', url), request));
    return respond(shell, { 'Cache-Control': 'no-cache' });
  },
};
