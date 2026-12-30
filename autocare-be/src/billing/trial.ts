import type { Prisma } from '@prisma/client';
import prisma from '../prisma';
import { dodoConfig, dodoProductId, PENDING_WINDOW_MS } from './dodo';

/** The free trial is a monthly Home subscription whose first charge comes after the trial. */
export const TRIAL_PLAN = 'home';
export const TRIAL_PERIOD = 'month';

export const trialDefaults = { onboardingEnabled: true, checklistEnabled: true, trialEnabled: true, trialDays: 30 };
export const trialUserFields = {
  trialClaimedAt: true, trialEndsAt: true, proUntil: true, manualPlanUntil: true, suspendedAt: true, vehicleLimitOverride: true,
} as const;
type TrialUser = Prisma.UserGetPayload<{ select: typeof trialUserFields }>;

export async function experienceSettings(db: Prisma.TransactionClient = prisma) {
  const row = await db.experienceConfig.findUnique({ where: { id: 'main' } });
  return row ? { onboardingEnabled: row.onboardingEnabled, checklistEnabled: row.checklistEnabled,
    trialEnabled: row.trialEnabled, trialDays: row.trialDays } : trialDefaults;
}

/** Held while settings change and while a trial is reserved, so a trial never starts with settings that were just replaced. */
export const lockTrialSettings = (db: Prisma.TransactionClient) => db.$queryRaw`SELECT pg_advisory_xact_lock(289129)::text`;

/** A trial needs a card, so there is none where checkout is not set up. */
export const trialOnSale = () => !!dodoConfig() && !!dodoProductId(TRIAL_PLAN, TRIAL_PERIOD);

/**
 * Free accounts only, once. A trial counts as used when Dodo confirms it, not when its payment page
 * is opened. A vehicle limit set by an admin would be lost when the trial ends, so those accounts keep it instead.
 */
export async function canStartTrial(db: Prisma.TransactionClient, userId: string, user: TrialUser, now = new Date()) {
  if (user.trialClaimedAt || user.suspendedAt || user.vehicleLimitOverride !== null || (user.proUntil && user.proUntil > now)) return false;
  return !await db.proCheckout.findFirst({ where: { userId, OR: [
    { status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: new Date(now.getTime() - PENDING_WINDOW_MS) } }, { paidUntil: { gt: now } },
  ] }, select: { id: true } });
}

/** End of the trial, while the trial is all the access this account has. Null once an admin or a payment gave it something else. */
export function trialAccessUntil(user: Pick<TrialUser, 'trialEndsAt' | 'proUntil' | 'manualPlanUntil'>, now = new Date()) {
  const end = user.trialEndsAt;
  if (!end || end <= now || user.proUntil?.getTime() !== end.getTime()) return null;
  // Trials from before a card was needed were stored as complimentary access with the same end.
  if (user.manualPlanUntil && user.manualPlanUntil > now && user.manualPlanUntil.getTime() !== end.getTime()) return null;
  return end;
}
