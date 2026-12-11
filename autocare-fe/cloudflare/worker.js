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

    if (url.hostname === 'www.riyalog.com' || /^\/en\/?$/.test(url.pathname)) {
      if (url.hostname === 'www.riyalog.com') url.hostname = 'riyalog.com';
      if (/^\/en\/?$/.test(url.pathname)) url.pathname = '/';
      return respond(Response.redirect(url, 308));
    }

    if (!staging && /^\/(?:en|si|ta)\/terms(?:[/.]|$)/.test(url.pathname)) {
      return respond(new Response('Not found', { status: 404 }));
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
        url.pathname === '/api' || /\.[a-z0-9]+$/i.test(url.pathname)) {
      return respond(asset);
    }

    // App routes like /home or /vehicles/edit have no exported file.
    const shell = await env.ASSETS.fetch(new Request(new URL('/app', url), request));
    return respond(shell, { 'Cache-Control': 'no-cache' });
  },
};
