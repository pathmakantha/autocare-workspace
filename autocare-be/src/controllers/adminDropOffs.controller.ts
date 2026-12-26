import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { dodoConfig } from '../billing/dodo';

const querySchema = z.object({ days: z.coerce.number().int().min(1).max(180).default(30) });
/** Someone this recent may still be typing their card number. */
const STILL_PAYING_MS = 30 * 60_000;
const LIST_SIZE = 200;

/** GET /api/admin/drop-offs — people who chose a paid plan and did not finish paying, newest first. */
export async function listDropOffs(req: Request, res: Response) {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid period' });
  const { days } = parsed.data;
  const now = Date.now();
  const mode = dodoConfig()?.mode ?? 'dodo_live';
  const intents = await prisma.checkoutIntent.findMany({
    where: { mode, updatedAt: { gte: new Date(now - days * 86_400_000) } }, orderBy: { updatedAt: 'desc' },
    include: { user: { select: { id: true, name: true, email: true, phone: true, proUntil: true } } },
  });
  const checkouts = await prisma.proCheckout.findMany({
    where: { id: { in: intents.flatMap((i) => i.checkoutId ?? []) }, OR: [{ subscriptionId: { not: null } }, { paidUntil: { not: null } }] },
    select: { id: true },
  });
  const paidCheckouts = new Set(checkouts.map((c) => c.id));

  const people = new Map<string, { latest: (typeof intents)[number]; reachedPayment: boolean; paid: boolean }>();
  for (const intent of intents) {
    const person = people.get(intent.userId) ?? { latest: intent, reachedPayment: false, paid: false };
    person.reachedPayment ||= !!intent.checkoutId;
    person.paid ||= !!intent.checkoutId && paidCheckouts.has(intent.checkoutId);
    people.set(intent.userId, person);
  }
  const all = [...people.values()];
  const dropped = all.filter(({ latest, paid }) => !paid && latest.updatedAt.getTime() < now - STILL_PAYING_MS &&
    !(latest.user.proUntil && latest.user.proUntil.getTime() > now));
  res.json({
    days,
    test: mode === 'dodo_test',
    started: all.length,
    reachedPayment: all.filter((p) => p.reachedPayment).length,
    paid: all.filter((p) => p.paid).length,
    total: dropped.length,
    people: dropped.slice(0, LIST_SIZE).map(({ latest }) => ({
      userId: latest.user.id, name: latest.user.name, email: latest.user.email, phone: latest.user.phone,
      plan: latest.plan, period: latest.period, currency: latest.currency, at: latest.updatedAt,
      stoppedAt: latest.failedAt ? 'failed' : latest.checkoutId ? 'payment' : 'contact',
    })),
  });
}
