import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { phoneSchema } from '../utils/phone';
import { isMailConfigured, sendMail } from '../utils/mailer';

const requestSchema = z.object({
  phone: phoneSchema,
  vehicles: z.number().int().min(1).max(100_000),
  message: z.string().trim().max(1000).default(''),
}).strict();
const unavailable = { message: 'Your request could not be sent. Please try again or email support@riyalog.com.' };

/** POST /api/billing/business-request — emails a signed-in person's request for a Business price. */
export async function requestBusinessPrice(req: Request, res: Response) {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    const phone = parsed.error.issues.some((issue) => issue.path[0] === 'phone');
    return res.status(400).json({ message: phone ? 'Enter a valid phone number' : 'Enter the number of vehicles' });
  }
  if (!isMailConfigured) return res.status(503).json(unavailable);
  const { phone, vehicles, message } = parsed.data;
  const user = await prisma.user.update({ where: { id: req.userId }, data: { phone }, select: { name: true, email: true } });
  try {
    const mail = await sendMail({
      to: 'support@riyalog.com',
      replyTo: user.email,
      subject: 'RiyaLog Business price request',
      text: `Name: ${user.name}\nEmail: ${user.email}\nPhone: ${phone}\nVehicles: ${vehicles}${message ? `\n\n${message}` : ''}`,
    });
    if (!mail.delivered) return res.status(503).json(unavailable);
  } catch (error) {
    console.error('[business] Request email failed:', (error as Error).message.slice(0, 200));
    return res.status(503).json(unavailable);
  }
  return res.sendStatus(204);
}
