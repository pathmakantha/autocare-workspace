import crypto from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import env from '../config/env';
import prisma from '../prisma';
import { isMailConfigured, mailProvider, sendMail } from '../utils/mailer';
import { buildReminderDigestEmail, buildTestEmail } from '../notifications/emails';
import {
  dueItemsForUser,
  runReminderEmails,
  unsubscribeUrl,
  verifyUnsubscribeToken,
} from '../notifications/reminderJob';

const preferencesSchema = z.object({ emailReminders: z.boolean() });

/** GET /api/notifications/preferences */
export async function getPreferences(req: Request, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { emailReminders: true } });
  if (!user) return res.status(404).json({ message: 'User not found' });
  // mailConfigured lets the app say "email isn't switched on yet" instead of a toggle
  // that silently does nothing.
  return res.json({ emailReminders: user.emailReminders, mailConfigured: isMailConfigured });
}

/** PATCH /api/notifications/preferences — `{ emailReminders: boolean }` */
export async function updatePreferences(req: Request, res: Response) {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { emailReminders: parsed.data.emailReminders },
    select: { emailReminders: true },
  });
  return res.json({ emailReminders: user.emailReminders, mailConfigured: isMailConfigured });
}

/**
 * POST /api/notifications/test — emails the caller what is due right now (ignoring what
 * was already sent, and without marking anything as sent), or a short "it works" note.
 */
export async function sendTestEmail(req: Request, res: Response) {
  if (!isMailConfigured) {
    return res.status(503).json({ message: 'Email is not set up on the server yet.' });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'User not found' });

  const items = await dueItemsForUser(user.id);
  const link = unsubscribeUrl(user.id);
  const email = items.length > 0 ? buildReminderDigestEmail(user.name, items, link) : buildTestEmail(user.name, link);
  try {
    await sendMail({ to: user.email, ...email });
  } catch (err) {
    console.error('[notifications] test email failed:', err);
    return res.status(502).json({ message: 'The email provider refused the message. Check the server logs.' });
  }
  return res.json({ sent: true, items: items.length });
}

function page(title: string, body: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:440px;margin:64px auto;padding:0 24px;color:#1a1c1c}
h1{font-size:20px}p{font-size:15px;line-height:22px;color:#4a4a55}button{background:#000666;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer}a{color:#000666}</style>
</head><body><h1>${title}</h1>${body}</body></html>`;
}

/** These two responses are the API's only HTML; loosen the JSON-only CSP just enough for them. */
function sendPage(res: Response, status: number, html: string) {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
  );
  return res.status(status).type('html').send(html);
}

const tokenOf = (req: Request) => (typeof req.query.token === 'string' ? req.query.token.slice(0, 200) : '');

/**
 * GET /api/notifications/unsubscribe?token=… — a confirmation page, not the action:
 * mail scanners open every link in an email, and a GET that unsubscribed would switch
 * reminders off for people who never clicked.
 */
export async function unsubscribePage(req: Request, res: Response) {
  const token = tokenOf(req);
  if (!verifyUnsubscribeToken(token)) {
    return sendPage(res, 400, page('Link not valid', '<p>This unsubscribe link is broken or incomplete.</p>'));
  }
  return sendPage(
    res,
    200,
    page(
      'Turn off reminder emails?',
      `<p>You will stop getting emails about upcoming licence, insurance, emission test and service dates. Reminders still show in the app.</p>
       <form method="post" action="?token=${encodeURIComponent(token)}"><button type="submit">Turn off emails</button></form>`
    )
  );
}

/** POST /api/notifications/unsubscribe?token=… — the form above, and mail apps' one-click unsubscribe. */
export async function unsubscribe(req: Request, res: Response) {
  const userId = verifyUnsubscribeToken(tokenOf(req));
  if (!userId) {
    return sendPage(res, 400, page('Link not valid', '<p>This unsubscribe link is broken or incomplete.</p>'));
  }
  await prisma.user.updateMany({ where: { id: userId }, data: { emailReminders: false } });
  return sendPage(
    res,
    200,
    page(
      'Reminder emails are off',
      `<p>You won't get reminder emails any more. You can switch them back on in the app's notification settings.</p>
       <p><a href="${env.appUrl}">Open AutoCare</a></p>`
    )
  );
}

function bearerMatches(header: string | undefined, secret: string): boolean {
  const given = Buffer.from(header ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** GET /api/cron/reminders — called once a day by Vercel Cron (see vercel.json). */
export async function reminderCron(req: Request, res: Response) {
  if (!env.cronSecret) {
    return res.status(503).json({ message: 'CRON_SECRET is not set; the reminder job is disabled.' });
  }
  if (!bearerMatches(req.headers.authorization, env.cronSecret)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const result = await runReminderEmails();
  console.log('[reminders] run finished', { provider: mailProvider, ...result });
  return res.json(result);
}
