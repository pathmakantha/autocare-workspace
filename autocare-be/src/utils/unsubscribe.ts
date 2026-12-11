import { createHmac, timingSafeEqual } from 'node:crypto';
import env from '../config/env';

const signature = (id: string) => createHmac('sha256', env.jwtSecret).update(`unsubscribe:${id}`).digest('base64url');

export function unsubscribeUrl(id: string) {
  const base = process.env.API_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  const url = new URL('/api/notifications/unsubscribe', base);
  url.searchParams.set('token', `${id}.${signature(id)}`);
  return url.href;
}

export function unsubscribeUserId(token: unknown): string | null {
  if (typeof token !== 'string') return null;
  const match = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/i.exec(token);
  if (!match) return null;
  const [, id, provided] = match;
  const actual = Buffer.from(provided);
  const expected = Buffer.from(signature(id));
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : null;
}
