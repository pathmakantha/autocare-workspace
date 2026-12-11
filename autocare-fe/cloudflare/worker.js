// Runs only for paths that have no static file (see wrangler.jsonc).
//  /cpc/fuel-prices  -> proxied to CEYPETCO (their API has no CORS for browsers)
//  anything else     -> the single-page app shell (app.html)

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

function withHeaders(response, extra = {}) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, ...extra })) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/cpc/fuel-prices') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405 });
      }
      const upstream = await fetch(FUEL_PRICES_URL, {
        headers: { Accept: 'application/json' },
        cf: { cacheTtl: 600, cacheEverything: true },
      });
      return withHeaders(upstream, { 'Cache-Control': 'public, max-age=600' });
    }

    // App routes like /home or /vehicles/edit: serve app.html with a 200.
    const shell = await env.ASSETS.fetch(new Request(new URL('/app', url), request));
    return withHeaders(shell, { 'Cache-Control': 'no-cache' });
  },
};
