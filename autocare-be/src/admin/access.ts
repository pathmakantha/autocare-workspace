import { createPublicKey, type JsonWebKey, type KeyObject } from 'crypto';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Who is behind a request from the admin site, proven by Cloudflare Access.
 *
 * Access signs in the admin (with MFA) in front of admin.riyalog.com and adds a signed token
 * to each request. The site's Worker passes that token on in ACCESS_HEADER. The API checks the
 * signature, issuer and audience itself, so calling the API directly gains nothing.
 */
export const ACCESS_HEADER = 'x-riyalog-access-token';

export interface AdminWebConfig {
  /** The only origin that may change anything with a cookie session. */
  origin: string;
  issuer: string;
  audience: string;
  /** Local development only: act as this account without Cloudflare Access. */
  devEmail: string | null;
}

function parseOrigin(value: string | undefined) {
  try {
    const url = new URL(value ?? '');
    return url.origin === value && (url.protocol === 'https:' || url.hostname === 'localhost') ? url.origin : null;
  } catch {
    return null;
  }
}

/** Null when anything is missing or malformed: the admin site then cannot sign in at all. */
export function adminWebConfig(): AdminWebConfig | null {
  const origin = parseOrigin(process.env.ADMIN_WEB_ORIGIN?.trim());
  if (!origin) return null;
  const local = !process.env.VERCEL && process.env.NODE_ENV !== 'production' && new URL(origin).hostname === 'localhost';
  const devEmail = local ? process.env.ADMIN_DEV_EMAIL?.trim().toLowerCase() || null : null;
  const team = process.env.CF_ACCESS_TEAM_DOMAIN?.trim().toLowerCase() ?? '';
  const audience = process.env.CF_ACCESS_AUD?.trim() ?? '';
  if (!devEmail && (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !/^[0-9a-f]{64}$/.test(audience))) return null;
  return { origin, issuer: `https://${team}`, audience, devEmail };
}

const KEYS_TTL_MS = 60 * 60_000;
const REFETCH_GAP_MS = 30_000;
let cache: { issuer: string; keys: Map<string, KeyObject>; fetchedAt: number } | null = null;

/** Cloudflare's signing keys. They rotate, so an unknown key ID triggers one new download. */
async function signingKey(issuer: string, kid: string) {
  const age = cache?.issuer === issuer ? Date.now() - cache.fetchedAt : Infinity;
  if (age > KEYS_TTL_MS || (!cache?.keys.has(kid) && age > REFETCH_GAP_MS)) {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Cloudflare Access keys unavailable (${response.status})`);
    const body = (await response.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
    const keys = new Map<string, KeyObject>();
    for (const key of body.keys ?? []) if (key.kid) keys.set(key.kid, createPublicKey({ key, format: 'jwk' }));
    cache = { issuer, keys, fetchedAt: Date.now() };
  }
  return cache?.keys.get(kid) ?? null;
}

const isLoopback = (address = '') => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);

/** The verified email, or null. Throws only when Cloudflare's keys cannot be downloaded. */
export async function accessEmail(req: Request, config: AdminWebConfig): Promise<string | null> {
  if (config.devEmail) return isLoopback(req.socket.remoteAddress) ? config.devEmail : null;
  const token = req.get(ACCESS_HEADER);
  if (!token || token.length > 8192) return null;
  const header = jwt.decode(token, { complete: true })?.header;
  if (header?.alg !== 'RS256' || !header.kid) return null;
  const key = await signingKey(config.issuer, header.kid);
  if (!key) return null;
  try {
    const claims = jwt.verify(token, key, { algorithms: ['RS256'], issuer: config.issuer, audience: config.audience });
    // Service tokens have no email, and tokens without an expiry are never issued by Access.
    if (typeof claims === 'string' || typeof claims.exp !== 'number' || typeof claims.email !== 'string') return null;
    return claims.email.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}
