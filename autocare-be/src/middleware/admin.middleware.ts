import { NextFunction, Request, RequestHandler, Response } from 'express';
import prisma from '../prisma';
import { asyncHandler } from './asyncHandler';
import { requireAuth } from './auth.middleware';
import { isAdminEmail, isSuperAdminEmail } from '../utils/admin';
import { adminWebConfig } from '../admin/access';
import { hasSessionCookie, readSession, sameOrigin, validCsrf } from '../admin/session';

/** Use after requireAuth. Answers 404, not 403, so the endpoint's existence is not advertised. */
async function checkAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.userId ? await prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } }) : null;
  if (!isAdminEmail(user?.email)) return res.status(404).json({ message: 'Not found' });
  req.adminEmail = user!.email;
  next();
}

export const requireAdmin: RequestHandler = asyncHandler(checkAdmin);

/** A configured admin site closes the bearer-token route in deployed environments.
 * A missing or malformed Access config must fail closed, not restore the weaker route.
 */
export const accessOnly = () => {
  if (process.env.ADMIN_REQUIRE_ACCESS === 'true') return true;
  const origin = process.env.ADMIN_WEB_ORIGIN?.trim();
  if (!origin) return false;
  // Only a direct local development server may keep the old in-app panel. A
  // public admin origin must never accept an app token in place of Access MFA.
  try {
    const host = new URL(origin).hostname;
    return process.env.NODE_ENV !== 'development' || !!process.env.VERCEL || !!process.env.VERCEL_ENV ||
      (host !== 'localhost' && host !== '127.0.0.1');
  } catch {
    return true;
  }
};

/**
 * A configured public admin site accepts only its Access-backed cookie session.
 * The legacy app bearer-token panel remains available only without that site, or
 * for direct local development. A bearer token is never read from a cookie.
 */
export const requireAdminIdentity: RequestHandler = asyncHandler(async (req, res, next) => {
  const config = adminWebConfig();
  if (req.headers.authorization || !config || !hasSessionCookie(req, config)) {
    if (accessOnly()) return res.status(401).json({ code: 'session_expired', message: 'Sign in on the admin site' });
    return requireAuth(req, res, (error?: unknown) => (error ? next(error) : requireAdmin(req, res, next)));
  }
  const result = await readSession(req, config);
  if ('error' in result) return res.status(401).json({ code: result.error, message: 'Sign in again' });
  if (req.method !== 'GET' && (!sameOrigin(req, config) || !validCsrf(req, config))) {
    return res.status(403).json({ code: 'csrf', message: 'This request did not come from the admin site' });
  }
  req.userId = result.user.id;
  req.adminEmail = result.user.email;
  req.adminSessionId = result.session.id;
  next();
});

export const requireSuperAdmin: RequestHandler = asyncHandler(async (req, res, next) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } });
  if (!isSuperAdminEmail(user?.email)) return res.status(403).json({ message: 'Super Admin permission required' });
  next();
});
