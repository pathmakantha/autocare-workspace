import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { accessKey } from './accessKeys';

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

/**
 * Skipping Access needs a deliberate local setup: NODE_ENV has to say "development", so a server
 * where it was forgotten is not mistaken for a developer's machine.
 */
const isLocalDevelopment = (origin: string) =>
  process.env.NODE_ENV === 'development' && !process.env.VERCEL && !process.env.VERCEL_ENV && new URL(origin).hostname === 'localhost';

/** Null when anything is missing or malformed: the admin site then cannot sign in at all. */
export function adminWebConfig(): AdminWebConfig | null {
  const origin = parseOrigin(process.env.ADMIN_WEB_ORIGIN?.trim());
  if (!origin) return null;
  const devEmail = isLocalDevelopment(origin) ? process.env.ADMIN_DEV_EMAIL?.trim().toLowerCase() || null : null;
  const team = process.env.CF_ACCESS_TEAM_DOMAIN?.trim().toLowerCase() ?? '';
  const audience = process.env.CF_ACCESS_AUD?.trim() ?? '';
  if (!devEmail && (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !/^[0-9a-f]{64}$/.test(audience))) return null;
  return { origin, issuer: `https://${team}`, audience, devEmail };
}

const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
/** What proxies and tunnels add. Behind one, every visitor seems to come from this machine. */
const PROXY_HEADERS = ['forwarded', 'via', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip', 'cf-connecting-ip', 'cf-ray'];
const isDirectLocalRequest = (req: Request) =>
  LOOPBACK.includes(req.socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') &&
  !PROXY_HEADERS.some((name) => req.headers[name] !== undefined);

/** The verified email, or null. Throws AccessKeysUnavailable when it cannot be checked now. */
export async function accessEmail(req: Request, config: AdminWebConfig): Promise<string | null> {
  if (config.devEmail) return isDirectLocalRequest(req) ? config.devEmail : null;
  return verifiedEmail(req.get(ACCESS_HEADER), config);
}

/** Checks one Access token for one application. `maxAge` also limits how old it may be. */
export async function verifiedEmail(token: string | undefined, config: { issuer: string; audience: string; maxAge?: string }): Promise<string | null> {
  if (!token || token.length > 8192) return null;
  const header = jwt.decode(token, { complete: true })?.header;
  if (header?.alg !== 'RS256' || !header.kid) return null;
  const key = await accessKey(config.issuer, header.kid);
  if (!key) return null;
  try {
    const claims = jwt.verify(token, key, { algorithms: ['RS256'], issuer: config.issuer, audience: config.audience, maxAge: config.maxAge });
    // Service tokens have no email, and tokens without an expiry are never issued by Access.
    if (typeof claims === 'string' || typeof claims.exp !== 'number' || typeof claims.email !== 'string') return null;
    return claims.email.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}
