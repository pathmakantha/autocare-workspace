import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../prisma';
import { sendMail } from '../utils/mailer';

const MAIL_WAIT_MS = 5000;

const submission = z.object({
  requestId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().max(2000).optional(),
  platform: z.enum(['ios', 'android', 'web']),
  appVersion: z.string().trim().min(1).max(20),
  language: z.string().trim().min(2).max(5),
}).strict();

type Feedback = z.infer<typeof submission>;

/** Tells support about new feedback. It is already stored, so a mail failure is only logged. */
async function notifySupport({ requestId, rating, message, platform, appVersion, language }: Feedback, signedIn: boolean) {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      sendMail({
        to: 'support@riyalog.com',
        subject: `RiyaLog app feedback: ${rating}/5`,
        text: [
          `Rating: ${rating}/5`,
          `From: ${signedIn ? 'signed-in user' : 'guest'}`,
          `App: ${appVersion} (${platform}, ${language})`,
          `Reference: ${requestId}`,
          '',
          message || '(no written feedback)',
        ].join('\n'),
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), MAIL_WAIT_MS);
      }),
    ]);
  } catch {
    console.warn('[feedback] Support notification failed');
  } finally {
    clearTimeout(timer);
  }
}

/** POST /api/feedback — private app feedback from guests and signed-in users. */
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
  await notifySupport(parsed.data, Boolean(req.userId));
  return res.status(201).json({ ok: true });
}
