import crypto from 'crypto';
import env from '../config/env';
import prisma from '../prisma';
import { isMailConfigured, sendMail } from '../utils/mailer';
import { collectDueItems, DueItem } from './dueItems';
import { buildReminderDigestEmail } from './emails';

/**
 * Unsubscribe links must work from an inbox with no session, so they carry an HMAC of
 * the user id instead of a login token. It never expires and only ever grants one
 * thing: turning reminder emails off for that one account.
 */
function unsubscribeSignature(userId: string): string {
  return crypto.createHmac('sha256', env.jwtSecret).update(`unsubscribe:${userId}`).digest('base64url');
}

export function unsubscribeToken(userId: string): string {
  return `${userId}.${unsubscribeSignature(userId)}`;
}

/** Returns the user id a token was issued for, or null if it is forged or malformed. */
export function verifyUnsubscribeToken(token: string): string | null {
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const userId = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(unsubscribeSignature(userId));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  return userId;
}

export function unsubscribeUrl(userId: string): string {
  return `${env.apiUrl}/api/notifications/unsubscribe?token=${encodeURIComponent(unsubscribeToken(userId))}`;
}

const vehicleSelect = {
  id: true,
  name: true,
  registrationNumber: true,
  mileage: true,
  licenseExpiry: true,
  insuranceExpiry: true,
  emissionTestExpiry: true,
  serviceReminderDate: true,
} as const;

/** Every item that is in a warning window today for one user, whether emailed before or not. */
export async function dueItemsForUser(userId: string, now = new Date()): Promise<DueItem[]> {
  const [vehicles, reminders] = await Promise.all([
    prisma.vehicle.findMany({ where: { userId }, select: vehicleSelect }),
    prisma.reminder.findMany({ where: { userId, completedAt: null } }),
  ]);
  return collectDueItems(vehicles, reminders, now);
}

export interface ReminderRunResult {
  mailConfigured: boolean;
  usersChecked: number;
  emailsSent: number;
  alertsSent: number;
  failures: number;
  /** True when the time budget ran out; the remaining users are picked up on the next run. */
  stoppedEarly: boolean;
}

const PAGE_SIZE = 100;
/** Resend's free tier allows a couple of requests a second; stay comfortably under it. */
const SEND_SPACING_MS = 600;
/** Leave headroom under the serverless function's time limit. */
const TIME_BUDGET_MS = 50_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The daily job: one digest email per user listing every alert that entered a new stage
 * since the last run. An alert is logged only after its email is accepted, so a failed
 * send is simply retried on the next run.
 */
export async function runReminderEmails(now = new Date()): Promise<ReminderRunResult> {
  const result: ReminderRunResult = {
    mailConfigured: isMailConfigured,
    usersChecked: 0,
    emailsSent: 0,
    alertsSent: 0,
    failures: 0,
    stoppedEarly: false,
  };
  // Without a provider nothing can be sent, and logging alerts as sent would lose them
  // for good once mail is switched on.
  if (!isMailConfigured) return result;

  const started = Date.now();
  let cursor: string | undefined;

  for (;;) {
    const users = await prisma.user.findMany({
      where: { emailReminders: true, vehicles: { some: {} } },
      select: { id: true, name: true, email: true },
      orderBy: { id: 'asc' },
      take: PAGE_SIZE,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
    });
    if (users.length === 0) break;

    for (const user of users) {
      if (Date.now() - started > TIME_BUDGET_MS) {
        result.stoppedEarly = true;
        return result;
      }
      result.usersChecked++;

      const items = await dueItemsForUser(user.id, now);
      if (items.length === 0) continue;
      const already = await prisma.notificationLog.findMany({
        where: { userId: user.id, key: { in: items.map((i) => i.key) } },
        select: { key: true },
      });
      const seen = new Set(already.map((l) => l.key));
      const fresh = items.filter((i) => !seen.has(i.key));
      if (fresh.length === 0) continue;

      try {
        const sent = await sendMail({
          to: user.email,
          ...buildReminderDigestEmail(user.name, fresh, unsubscribeUrl(user.id)),
        });
        if (!sent.delivered) continue;
        await prisma.notificationLog.createMany({
          data: fresh.map((i) => ({ userId: user.id, key: i.key })),
          skipDuplicates: true,
        });
        result.emailsSent++;
        result.alertsSent += fresh.length;
      } catch (err) {
        result.failures++;
        // The error, not the address: hosted logs are not the place for user emails.
        console.error(`[reminders] email for user ${user.id} failed:`, err);
      }
      await sleep(SEND_SPACING_MS);
    }
    cursor = users[users.length - 1].id;
  }

  // Keys carry their due date, so old rows can never match again; keep the table small.
  await prisma.notificationLog.deleteMany({
    where: { sentAt: { lt: new Date(now.getTime() - 400 * 86_400_000) } },
  });
  return result;
}
