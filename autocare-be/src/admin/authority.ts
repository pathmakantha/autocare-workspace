import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { isSuperAdminEmail } from '../utils/admin';
import { openSessions } from './session';

/** A refusal that the admin router answers with its own status and code (admin.routes.ts). */
export class AdminError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

type Db = Prisma.TransactionClient;
/** Run inside the transaction that makes the change. `users` are the accounts it changes. */
export type Authorize = (db: Db, users?: string[], endingSessions?: string[]) => Promise<void>;

const ordered = (ids: (string | undefined)[]) => [...new Set(ids.filter((id): id is string => !!id))].sort();

/**
 * Checks the admin again at the moment of the change. The middleware's check is not enough: the
 * session could be revoked between that check and the commit.
 *
 * The session and account rows stay locked until the transaction ends, and revoking, signing out,
 * suspending and changing a password all update one of them. So either the change commits first
 * and the revocation waits for it, or the revocation commits first and the change is refused.
 *
 * Locks are always taken in the same order, sessions and then accounts, each sorted by ID, so
 * two admins acting on each other cannot deadlock. Call no provider while holding them.
 */
export function authorizeChange(req: Request): Authorize {
  const { userId, adminSessionId, tokenVersion } = req;
  return async (db, users = [], endingSessions = []) => {
    const sessions = ordered([adminSessionId, ...endingSessions]);
    if (endingSessions.length) {
      await db.$queryRaw`SELECT id FROM "AdminSession" WHERE id IN (${Prisma.join(sessions)}) ORDER BY id FOR UPDATE`;
    } else if (sessions.length) {
      await db.$queryRaw`SELECT id FROM "AdminSession" WHERE id IN (${Prisma.join(sessions)}) ORDER BY id FOR SHARE`;
    }
    await db.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(ordered([userId, ...users]))}) ORDER BY id FOR UPDATE`;

    const session = adminSessionId
      ? await db.adminSession.findFirst({ where: { id: adminSessionId, userId, ...openSessions() }, select: { tokenVersion: true } })
      : { tokenVersion }; // The app's bearer token, whose version requireAuth has read.
    const actor = await db.user.findUnique({ where: { id: userId }, select: { email: true, tokenVersion: true, suspendedAt: true } });
    if (!session || !actor || actor.suspendedAt || actor.tokenVersion !== session.tokenVersion) {
      throw new AdminError(401, 'session_expired', 'Your session has ended. Sign in again.');
    }
    if (!isSuperAdminEmail(actor.email)) throw new AdminError(403, 'forbidden', 'Super Admin permission required');
  };
}
