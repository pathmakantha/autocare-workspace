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

/** With this on, the app's own session token no longer opens admin endpoints: only Access with MFA does. */
export const accessOnly = () => process.env.ADMIN_REQUIRE_ACCESS === 'true';

/**
 * Two ways in: the app's bearer token (the panel inside RiyaLog) and the admin site's cookie
 * session. A bearer token is never read from a cookie, so only the second needs CSRF checks.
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
