import type { Request, Response } from 'express';
import { z } from 'zod';
import { isMailConfigured, sendMail } from '../utils/mailer';

const verification = z.object({ success: z.literal(true), hostname: z.string(), action: z.literal('contact') });

const submission = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
  token: z.string().min(1).max(2048),
}).strict();

function configuration() {
  const sitekey = process.env.TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const hostname = process.env.CONTACT_FORM_HOSTNAME;
  if (!sitekey || !secret || !hostname || !isMailConfigured) return null;
  return { sitekey, secret, hostname };
}

export function contactConfig(_req: Request, res: Response) {
  const config = configuration();
  res.set('Cache-Control', 'no-store').json({ sitekey: config?.sitekey ?? null });
}

export async function submitContact(req: Request, res: Response) {
  const config = configuration();
  if (!config) return res.status(503).json({ error: 'unavailable' });
  const form = submission.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'invalid' });
  const { name, email, message, token } = form.data;
  try {
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: config.secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) return res.status(503).json({ error: 'unavailable' });
    const check = verification.safeParse(await result.json());
    if (!check.success || check.data.hostname !== config.hostname) {
      return res.status(400).json({ error: 'verification' });
    }
    const mail = await sendMail({
      to: 'support@riyalog.com',
      replyTo: email,
      subject: 'RiyaLog website enquiry',
      text: `Name: ${name}\nReply email: ${email}\n\n${message}`,
    });
    if (!mail.delivered) return res.status(503).json({ error: 'unavailable' });
    return res.status(201).json({ ok: true });
  } catch {
    return res.status(503).json({ error: 'unavailable' });
  }
}
