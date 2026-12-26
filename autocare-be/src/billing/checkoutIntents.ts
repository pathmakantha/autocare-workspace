import prisma from '../prisma';
import type { BillingPeriod, PaidPlan, PlanCurrency } from './plans';

const DAY = 86_400_000;
const REUSE_MS = DAY;
/** Stated in the privacy policy. */
const KEEP_MS = 180 * DAY;

/**
 * Notes that someone chose a paid plan, and with a checkoutId that they reached the payment
 * page. Choosing again within a day continues the same attempt. Only used to see where people
 * stop: it never affects access.
 */
export async function recordIntent(input: {
  userId: string; mode: string; plan: PaidPlan; period: BillingPeriod; currency: PlanCurrency; checkoutId?: string;
}) {
  const { userId, mode, ...choice } = input;
  const now = Date.now();
  const open = await prisma.checkoutIntent.findFirst({
    where: { userId, mode, updatedAt: { gt: new Date(now - REUSE_MS) } }, orderBy: { updatedAt: 'desc' }, select: { id: true },
  });
  if (open) {
    await prisma.checkoutIntent.update({ where: { id: open.id }, data: { ...choice, ...(choice.checkoutId ? { failedAt: null } : {}) } });
  } else {
    await prisma.checkoutIntent.create({ data: { userId, mode, ...choice } });
    await prisma.checkoutIntent.deleteMany({ where: { updatedAt: { lt: new Date(now - KEEP_MS) } } });
  }
}

export const recordFailedPayment = (checkoutId: string) =>
  prisma.checkoutIntent.updateMany({ where: { checkoutId, failedAt: null }, data: { failedAt: new Date() } });

/** Called by the daily jobs endpoint even when no new checkouts are started. */
export const pruneCheckoutIntents = (now = Date.now()) =>
  prisma.checkoutIntent.deleteMany({ where: { updatedAt: { lt: new Date(now - KEEP_MS) } } });

/** Tracking must never stop someone from paying. */
export const untracked = (error: unknown) => console.warn('[dodo] Drop-off tracking failed:', (error as Error).name);
