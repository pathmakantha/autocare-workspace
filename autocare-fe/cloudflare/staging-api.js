// Passes stag.riyalog.com/api/* to the staging API. Cloudflare Access runs before the Worker and
// signs each request; the API verifies that signature itself, so nothing here is a secret and the
// Worker's own check only saves a round trip. Production never calls this file.
export const STAGING_HOST = 'stag.riyalog.com';
const API_ORIGIN = 'https://riyalog-staging-api.vercel.app';

// Read by autocare-be/src/staging/access.ts.
const ACCESS_HEADER = 'X-RiyaLog-Staging-Access-Token';
const COUNTRY_HEADER = 'X-RiyaLog-Staging-Country';

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];
/** Everything else a client sends stays here: cookies, forwarding headers, other credentials. */
const REQUEST_HEADERS = ['accept', 'accept-language', 'content-encoding', 'content-type'];
const RESPONSE_HEADERS = ['content-disposition', 'content-language', 'content-security-policy', 'content-type', 'ratelimit', 'ratelimit-policy', 'retry-after'];
/** RiyaLog sessions are JWTs. Any other kind of Authorization is not meant for this API. */
const SESSION = /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/;

/** The API's own limit for an 8 MB document in base64. Vercel may refuse large bodies earlier. */
const MAX_BODY_BYTES = Math.ceil((8 * 1024 * 1024 * 4) / 3) + 64 * 1024;
/** Just under the 120 seconds that the app waits for an upload. */
const TIMEOUT_MS = 115_000;

const json = (status, code, message, headers) => Response.json({ code, message }, { status, headers });

/** Counts the bytes that really arrive, because Content-Length can be missing or wrong. Null when too large. */
async function readBody(request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return null;
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

export async function stagingApi(request, url) {
  if (!METHODS.includes(request.method)) return json(405, 'method_not_allowed', 'Method not allowed', { Allow: METHODS.join(', ') });
  // 403, not 401: the app answers a 401 by dropping the RiyaLog session.
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return json(403, 'access_required', 'Staging access required');

  let body;
  if (!['GET', 'HEAD'].includes(request.method)) {
    try { body = await readBody(request); } catch { return json(400, 'bad_request', 'The request could not be read. Try again.'); }
    if (body === null) return json(413, 'too_large', 'Request body is too large');
  }

  const headers = new Headers({ [ACCESS_HEADER]: token });
  for (const name of REQUEST_HEADERS) if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  const authorization = request.headers.get('authorization');
  if (authorization && SESSION.test(authorization)) headers.set('authorization', authorization);
  if (request.cf?.country) headers.set(COUNTRY_HEADER, request.cf.country);

  // Only the path and query come from the request, and the path starts with /api/.
  const target = new URL(API_ORIGIN);
  target.pathname = url.pathname;
  target.search = url.search;

  let upstream;
  try {
    upstream = await fetch(target, { method: request.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    return error?.name === 'TimeoutError'
      ? json(504, 'api_timeout', 'The staging API took too long to answer.')
      : json(502, 'api_unreachable', 'The staging API did not answer. Try again in a moment.');
  }
  // The API never redirects. Passing one on could send the browser, or its data, elsewhere.
  if (upstream.status >= 300 && upstream.status < 400) return json(502, 'api_unreachable', 'The staging API gave an unexpected answer.');
  const response = new Response(upstream.body, { status: upstream.status });
  for (const name of RESPONSE_HEADERS) if (upstream.headers.has(name)) response.headers.set(name, upstream.headers.get(name));
  return response;
}
