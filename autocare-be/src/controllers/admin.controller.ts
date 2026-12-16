import type { Request, Response } from 'express';
import prisma from '../prisma';
import { PRO_AMOUNT, PRO_CURRENCY } from '../billing/payhere';
import { cloudflareTraffic, CloudflareTrafficUnavailable } from '../admin/cloudflare';
import { spendings } from '../admin/spendings';

const DAY_MS = 86_400_000;
const colomboDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' });

/** The last `count` calendar days in Sri Lanka time, oldest first, as YYYY-MM-DD. */
function lastDays(count: number) {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => colomboDay.format(new Date(now - (count - 1 - i) * DAY_MS)));
}

/**
 * GET /api/admin/stats — read-only numbers for the owner's dashboard. Only counts and
 * totals leave the server: no emails, names or other personal data of users.
 */
export async function adminStats(_req: Request, res: Response) {
  const now = new Date();
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const in30 = new Date(now.getTime() + 30 * DAY_MS);

  const [
    totalUsers, new7, new30, googleUsers, proUsers, proExpiring, vehicles, services, expenses, fuelLogs, documents,
    signupRows, paidActive, paidStopped, checkoutsPending,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: ago(7) } } }),
    prisma.user.count({ where: { createdAt: { gte: ago(30) } } }),
    prisma.user.count({ where: { firebaseUid: { not: null } } }),
    prisma.user.count({ where: { proUntil: { gt: now } } }),
    prisma.user.count({ where: { proUntil: { gt: now, lte: in30 } } }),
    prisma.vehicle.count(),
    prisma.maintenanceRecord.count(),
    prisma.expense.count(),
    prisma.fuelLog.count(),
    prisma.document.count(),
    prisma.$queryRaw<{ day: string; count: bigint }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS day, count(*) AS count
      FROM "User" WHERE "createdAt" >= ${ago(31)} GROUP BY 1`,
    prisma.proCheckout.count({ where: { mode: 'live', status: 'ACTIVE' } }),
    prisma.proCheckout.count({ where: { mode: 'live', status: 'STOPPED' } }),
    prisma.proCheckout.count({ where: { mode: 'live', status: 'PENDING', createdAt: { gte: ago(30) } } }),
  ]);

  const byDay = new Map(signupRows.map((r) => [r.day, Number(r.count)]));
  const traffic = await cloudflareTraffic().catch((error: unknown) => ({
    error: error instanceof CloudflareTrafficUnavailable ? error.message : 'Website traffic unavailable. Cloudflare could not return analytics.',
  }));
  const costs = spendings();

  res.json({
    generatedAt: now.toISOString(),
    users: {
      total: totalUsers,
      new7d: new7,
      new30d: new30,
      google: googleUsers,
      signups: lastDays(30).map((day) => ({ day, count: byDay.get(day) ?? 0 })),
    },
    pro: {
      active: proUsers,
      paying: paidActive,
      // Pro granted by hand (or a paid period that has not lapsed yet after cancelling).
      other: Math.max(0, proUsers - paidActive),
      expiringIn30d: proExpiring,
      cancelled: paidStopped,
      pendingCheckouts30d: checkoutsPending,
      price: { amount: Number(PRO_AMOUNT), currency: PRO_CURRENCY, period: 'month' },
      monthlyRevenue: paidActive * Number(PRO_AMOUNT),
    },
    usage: { vehicles, services, expenses, fuelLogs, documents },
    traffic,
    spendings: costs,
  });
}
