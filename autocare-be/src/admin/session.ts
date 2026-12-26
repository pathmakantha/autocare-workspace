import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import env from '../config/env';
import prisma from '../prisma';
import { isAdminEmail } from '../utils/admin';
import { accessEmail, type AdminWebConfig } from './access';

export const SESSION_HOURS = 8;
export const IDLE_MINUTES = 30;
export const CSRF_HEADER = 'x-csrf-token';
const TOUCH_MS = 60_000;

// "__Host-" makes browsers insist on HTTPS, this exact host and the whole path. It cannot be
// used over plain HTTP, so local development has its own name.
const cookieName = (config: AdminWebConfig) => (config.origin.startsWith('https:') ? '__Host-riyalog_admin' : 'riyalog_admin_dev');
const cookieOptions = (config: AdminWebConfig) =>
  ({ httpOnly: true, secure: config.origin.startsWith('https:'), sameSite: 'strict', path: '/' }) as const;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
/** Tied to the session token, so it needs no storage and ends with the session. */
const csrfFor = (token: string) => createHmac('sha256', env.jwtSecret).update(`admin-csrf:${token}`).digest('base64url');

function readToken(req: Request, config: AdminWebConfig) {
  const prefix = `${cookieName(config)}=`;
  const value = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return value && /^[\w-]{43}$/.test(value) ? value : null;
}

export const hasSessionCookie = (req: Request, config: AdminWebConfig) => readToken(req, config) !== null;
export const sameOrigin = (req: Request, config: AdminWebConfig) => req.get('origin') === config.origin;

export function validCsrf(req: Request, config: AdminWebConfig) {
  const token = readToken(req, config);
  const given = Buffer.from(req.get(CSRF_HEADER) ?? '');
  const expected = Buffer.from(token ? csrfFor(token) : '');
  return expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function createSession(req: Request, res: Response, config: AdminWebConfig, user: { id: string; tokenVersion: number }) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  const session = await prisma.adminSession.create({ data: {
    tokenHash: hash(token), userId: user.id, tokenVersion: user.tokenVersion, expiresAt, userAgent: req.get('user-agent')?.slice(0, 200),
  } });
  res.cookie(cookieName(config), token, { ...cookieOptions(config), expires: expiresAt });
  return { id: session.id, expiresAt, csrf: csrfFor(token) };
}

export const clearSessionCookie = (res: Response, config: AdminWebConfig) => { res.clearCookie(cookieName(config), cookieOptions(config)); };
export const openSessions = (now = new Date()) =>
  ({ revokedAt: null, expiresAt: { gt: now }, lastSeenAt: { gt: new Date(now.getTime() - IDLE_MINUTES * 60_000) } });

export type SessionFailure = 'access_required' | 'session_expired';

/**
 * Checks everything again on every request: the Access token, the session row, that both belong
 * to the same person, and that the account is still an active admin.
 */
export async function readSession(req: Request, config: AdminWebConfig) {
  const token = readToken(req, config);
  const email = await accessEmail(req, config);
  if (!email) return { error: 'access_required' as SessionFailure };
  const session = token ? await prisma.adminSession.findFirst({
    where: { tokenHash: hash(token), ...openSessions() },
    include: { user: { select: { id: true, name: true, email: true, tokenVersion: true, suspendedAt: true } } },
  }) : null;
  const user = session?.user;
  if (!token || !session || !user || user.suspendedAt || user.tokenVersion !== session.tokenVersion ||
      user.email.toLowerCase() !== email || !isAdminEmail(email)) {
    return { error: 'session_expired' as SessionFailure };
  }
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_MS) {
    // Only an open session is extended, so this cannot bring back one revoked a moment ago.
    await prisma.adminSession.updateMany({ where: { id: session.id, revokedAt: null }, data: { lastSeenAt: new Date() } });
  }
  return { session, user, csrf: csrfFor(token) };
}
