import { NextFunction, Request, RequestHandler, Response } from 'express';
import prisma from '../prisma';
import { asyncHandler } from './asyncHandler';
import { isAdminEmail } from '../utils/admin';

/** Use after requireAuth. Answers 404, not 403, so the endpoint's existence is not advertised. */
async function checkAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.userId ? await prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } }) : null;
  if (!isAdminEmail(user?.email)) return res.status(404).json({ message: 'Not found' });
  next();
}

export const requireAdmin: RequestHandler = asyncHandler(checkAdmin);
