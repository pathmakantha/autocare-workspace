import { NextFunction, Request, RequestHandler, Response } from 'express';
import prisma from '../prisma';
import { asyncHandler } from './asyncHandler';
import { verifyToken } from '../utils/jwt';

const UNAUTHORIZED = { message: 'Invalid or expired token' } as const;

/**
 * Verifies the bearer token, then confirms the account still exists and that the
 * token has not been revoked.
 *
 * The extra database read per request is deliberate: without it a stolen token stays
 * valid for its full lifetime even after a password reset or account deletion, since
 * nothing about a signed JWT can be withdrawn on its own.
 */
async function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Missing or invalid Authorization header' });
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) return res.status(401).json(UNAUTHORIZED);

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return res.status(401).json(UNAUTHORIZED);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, tokenVersion: true, suspendedAt: true },
  });
  if (!user || user.suspendedAt || user.tokenVersion !== payload.tokenVersion) {
    return res.status(401).json(UNAUTHORIZED);
  }

  req.userId = user.id;
  req.tokenVersion = user.tokenVersion;
  next();
}

/**
 * Wrapped because it reads the database: an async middleware that rejects would
 * otherwise hang the request instead of returning a 500 (see asyncHandler).
 */
export const requireAuth: RequestHandler = asyncHandler(authenticate);
