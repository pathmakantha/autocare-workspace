import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { accessEmail, adminWebConfig } from '../admin/access';
import { authorizeChange } from '../admin/authority';
import { clearSessionCookie, createSession, IDLE_MINUTES, openSessions, readSession, sameOrigin, validCsrf } from '../admin/session';
import { defaultEnvironment } from '../billing/environment';
import { isAdminEmail, isSuperAdminEmail } from '../utils/admin';

const NOT_CONFIGURED = { code: 'not_configured', message: 'Admin sign-in is not set up on this API' };
const FORBIDDEN = { code: 'csrf', message: 'This request did not come from the admin site' };
const dto = (user: { id: string; name: string; email: string }, csrf: string, expiresAt: Date) =>
  ({ user: { id: user.id, name: user.name, email: user.email }, canManage: isSuperAdminEmail(user.email), csrf, expiresAt, idleMinutes: IDLE_MINUTES, environment: defaultEnvironment() });

/** GET /api/admin/session — the open session, with the CSRF token the page keeps in memory. */
export async function currentSession(req: Request, res: Response) {
  const config = adminWebConfig();
  if (!config) return res.status(503).json(NOT_CONFIGURED);
  const result = await readSession(req, config);
  if ('error' in result) return res.status(401).json({ code: result.error, message: 'Sign in' });
  return res.json(dto(result.user, result.csrf, result.session.expiresAt));
}

/** POST /api/admin/session — trades a verified Cloudflare Access identity for a short session. */
export async function signIn(req: Request, res: Response) {
  const config = adminWebConfig();
  if (!config) return res.status(503).json(NOT_CONFIGURED);
  if (!sameOrigin(req, config)) return res.status(403).json(FORBIDDEN);
  const email = await accessEmail(req, config);
  if (!email) return res.status(401).json({ code: 'access_required', message: 'Cloudflare Access sign-in is missing or has expired' });
  const user = isAdminEmail(email) ? await prisma.user.findUnique({
    where: { email }, select: { id: true, name: true, email: true, tokenVersion: true, suspendedAt: true },
  }) : null;
  if (!user || user.suspendedAt) return res.status(403).json({ code: 'not_admin', message: 'This account has no admin access' });

  // A browser holds one session. Signing in again replaces it instead of leaving it open.
  const previous = await readSession(req, config);
  if ('session' in previous && previous.session) {
    await prisma.adminSession.updateMany({ where: { id: previous.session.id }, data: { revokedAt: new Date() } });
  }
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } });
  const session = await createSession(req, res, config, user);
  await prisma.adminAuditLog.create({ data: {
    actorId: user.id, actorEmail: user.email, targetId: user.id, action: 'ADMIN_SIGN_IN',
    reason: config.devEmail ? 'Local development sign-in' : 'Signed in through Cloudflare Access', before: {}, after: { sessionId: session.id },
  } });
  return res.status(201).json(dto(user, session.csrf, session.expiresAt));
}

/** DELETE /api/admin/session — always clears the cookie; the row is revoked when it is still open. */
export async function signOut(req: Request, res: Response) {
  const config = adminWebConfig();
  if (!config) return res.status(503).json(NOT_CONFIGURED);
  if (!sameOrigin(req, config)) return res.status(403).json(FORBIDDEN);
  const result = await readSession(req, config);
  if ('session' in result && result.session) {
    if (!validCsrf(req, config)) return res.status(403).json(FORBIDDEN);
    await prisma.$transaction([
      prisma.adminSession.updateMany({ where: { id: result.session.id, revokedAt: null }, data: { revokedAt: new Date() } }),
      prisma.adminAuditLog.create({ data: {
        actorId: result.user.id, actorEmail: result.user.email, targetId: result.user.id, action: 'ADMIN_SIGN_OUT', reason: 'Signed out', before: { sessionId: result.session.id }, after: {},
      } }),
    ]);
  }
  clearSessionCookie(res, config);
  return res.status(204).end();
}

/** GET /api/admin/sessions — who is signed in to the admin site now. */
export async function listSessions(req: Request, res: Response) {
  const rows = await prisma.adminSession.findMany({
    where: openSessions(), orderBy: { lastSeenAt: 'desc' }, take: 100,
    select: { id: true, userAgent: true, createdAt: true, lastSeenAt: true, expiresAt: true, user: { select: { email: true } } },
  });
  res.json({ items: rows.map(({ user, ...row }) => ({ ...row, email: user.email, current: row.id === req.adminSessionId })), canManage: isSuperAdminEmail(req.adminEmail) });
}

/** POST /api/admin/sessions/:id/revoke — works on the very next request of that session. */
export async function revokeSession(req: Request, res: Response) {
  const body = z.object({ reason: z.string().trim().min(3).max(500) }).strict().safeParse(req.body);
  if (!body.success) return res.status(400).json({ message: 'A reason is required' });
  const authorize = authorizeChange(req);
  const done = await prisma.$transaction(async (db) => {
    await authorize(db, [], [req.params.id]);
    const session = await db.adminSession.findUnique({ where: { id: req.params.id }, select: { userId: true } });
    const { count } = await db.adminSession.updateMany({ where: { id: req.params.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!session || !count) return false;
    await db.adminAuditLog.create({ data: {
      actorId: req.userId!, actorEmail: req.adminEmail, targetId: session.userId, action: 'ADMIN_SESSION_REVOKE', reason: body.data.reason,
      before: { sessionId: req.params.id, revoked: false }, after: { sessionId: req.params.id, revoked: true },
    } });
    return true;
  }, { timeout: 15_000 }); // It may have to wait for a change that this session is just making.
  return done ? res.json({ ok: true }) : res.status(404).json({ message: 'Session not found or already ended' });
}
