import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../prisma';

const submission = z.object({
  requestId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().max(2000).optional(),
  platform: z.enum(['ios', 'android', 'web']),
  appVersion: z.string().trim().min(1).max(20),
  language: z.string().trim().min(2).max(5),
}).strict();

/** POST /api/feedback — private app feedback from guests and signed-in users. Only the admin panel shows it. */
export async function submitFeedback(req: Request, res: Response) {
  const parsed = submission.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'A rating from 1 to 5 is required' });
  const { requestId, message, ...details } = parsed.data;
  try {
    await prisma.appFeedback.create({
      data: { id: requestId, message: message || null, ...details, userId: req.userId ?? null },
    });
  } catch (e) {
    // The first attempt was stored but its response was lost.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return res.status(201).json({ ok: true });
    throw e;
  }
  return res.status(201).json({ ok: true });
}
