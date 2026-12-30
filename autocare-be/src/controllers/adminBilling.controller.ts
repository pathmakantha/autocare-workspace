import type { Request, Response } from 'express';
import { Prisma, type ProCheckout } from '@prisma/client';
import { z } from 'zod';
import prisma from '../prisma';
import { AdminError, authorizeChange } from '../admin/authority';
import { dodoConfig, dodoProductId, listPayouts } from '../billing/dodo';
import {
  defaultEnvironment, environmentSchema, isTestMode, modesOf, providerOf, renewingWhere, stateWhere, SUBSCRIPTION_STATES, subscriptionState,
  type BillingEnvironment,
} from '../billing/environment';
import { errorCode, failEvent, beginEvent, finishEvent, needsAttention, type SyncOutcome } from '../billing/events';
import { payHereConfig } from '../billing/payhere';
import { isSuperAdminEmail } from '../utils/admin';
import { BILLING_PERIODS, PAID_PLANS, PLAN_PRICES, type BillingPeriod, type PaidPlan, type PlanCurrency } from '../billing/plans';
import { processDodoEvent, settlePending, syncSubscription } from './dodo.controller';
import { reconcile } from './proCheckout.controller';

const PAGE = 20;
const DAY = 86_400_000;
const page = z.coerce.number().int().min(1).max(10_000).default(1);
const search = z.string().trim().max(100).default('');
const reason = z.string().trim().min(3).max(500);
const person = { select: { id: true, name: true, email: true } } as const;
const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
const matchesUser = (value: string) => ({ user: { is: { OR: [{ name: contains(value) }, { email: contains(value) }] } } });

const subscriptionSelect = {
  id: true, mode: true, status: true, plan: true, period: true, currency: true, subscriptionId: true, providerStatus: true, paidUntil: true,
  recurringAmount: true, nextBillingAt: true, cancelAtPeriodEnd: true, trialEndsAt: true, syncedAt: true, createdAt: true, user: person,
} as const;
type SubscriptionRow = Prisma.ProCheckoutGetPayload<{ select: typeof subscriptionSelect }>;

export function subscriptionSummary({ status, mode, ...row }: SubscriptionRow) {
  return {
    ...row, provider: providerOf(mode), test: isTestMode(mode), state: subscriptionState({ status, ...row }),
    renews: status === 'ACTIVE', canSync: canSync({ mode, ...row }),
  };
}
const canSync = (row: Pick<ProCheckout, 'mode' | 'subscriptionId'>) =>
  providerOf(row.mode) === 'dodo' ? dodoConfig()?.mode === row.mode : !!row.subscriptionId && !!payHereConfig(row.mode);

/** The limit counts within each environment, so test records cannot push live ones out of the list. */
export const recentSubscriptions = async (userId: string, environments: BillingEnvironment[]) =>
  (await Promise.all(environments.map((environment) => prisma.proCheckout.findMany({ where: { userId, mode: modesOf(environment) }, select: subscriptionSelect, orderBy: { createdAt: 'desc' }, take: 25 }))))
    .flat().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map(subscriptionSummary);

const paymentSelect = {
  id: true, mode: true, providerPaymentId: true, subscriptionId: true, plan: true, period: true, status: true, currency: true, amount: true,
  tax: true, refundStatus: true, refundedAmount: true, refundedAt: true, disputeStatus: true, failureCode: true, settlementCurrency: true,
  settlementAmount: true, feeAmount: true, netAmount: true, paidAt: true, syncedAt: true, user: person,
} as const;
const paymentSummary = ({ mode, ...row }: Prisma.BillingPaymentGetPayload<{ select: typeof paymentSelect }>) =>
  ({ ...row, provider: providerOf(mode), test: isTestMode(mode) });
export const recentPayments = async (userId: string, environments: BillingEnvironment[]) =>
  (await Promise.all(environments.map((environment) => prisma.billingPayment.findMany({ where: { userId, mode: modesOf(environment) }, select: paymentSelect, orderBy: { paidAt: 'desc' }, take: 25 }))))
    .flat().sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime()).map(paymentSummary);

// ---- Overview ---------------------------------------------------------------------------

const PAST_MONTHS = 12;
/** First moment, in Sri Lanka time, of the month `back` months ago. */
function monthStart(back: number, now = new Date()) {
  const local = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - back, 1) - 330 * 60_000);
}
const monthKey = (date: Date) => new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 7);

const listPrice = (row: { currency: string; plan: string; period: string }) =>
  Math.round(((PLAN_PRICES[row.currency as PlanCurrency]?.[row.plan as PaidPlan]?.[row.period as BillingPeriod]) ?? 0) * 100);

/** GET /api/admin/billing/summary */
export async function billingSummary(req: Request, res: Response) {
  const parsed = z.object({ environment: environmentSchema }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid environment' });
  const environment = parsed.data.environment ?? defaultEnvironment();
  const mode = modesOf(environment);
  const now = new Date();
  const since = monthStart(PAST_MONTHS - 1, now);
  const open = { suspendedAt: null };
  const [total, free, homePlus, paidTier, complimentary, new30, renewing, states, months, fees, unknownRefunds, failed30, disputes, attention] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { ...open, OR: [{ proUntil: null }, { proUntil: { lte: now } }] } }),
    prisma.user.count({ where: { ...open, proUntil: { gt: now }, homePlusUntil: { gt: now } } }),
    prisma.user.count({ where: { ...open, proUntil: { gt: now } } }),
    prisma.user.count({ where: { ...open, proUntil: { gt: now }, manualPlanUntil: { gt: now } } }),
    prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 30 * DAY) } } }),
    prisma.proCheckout.groupBy({ by: ['plan', 'period', 'currency', 'recurringAmount'], where: { mode, ...renewingWhere(now) }, _count: { _all: true } }),
    Promise.all((['active', 'past_due', 'paused', 'cancelling'] as const).map(async (state) =>
      [state, await prisma.proCheckout.count({ where: { mode, ...stateWhere(state, now) } })] as const)),
    prisma.$queryRaw<{ month: string; currency: string; gross: bigint | null; refunded: bigint | null; paid: bigint; failed: bigint }[]>`
      SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Colombo', 'YYYY-MM') AS month, currency,
        sum(amount) FILTER (WHERE status = 'succeeded') AS gross, sum("refundedAmount") AS refunded,
        count(*) FILTER (WHERE status = 'succeeded') AS paid, count(*) FILTER (WHERE status = 'failed') AS failed
      FROM "BillingPayment" WHERE mode IN (${Prisma.join(mode.in)}) AND "paidAt" >= ${since}
      GROUP BY 1, 2 ORDER BY 1, 2`,
    prisma.billingPayment.groupBy({
      by: ['settlementCurrency'], where: { mode, status: 'succeeded', paidAt: { gte: since }, feeAmount: { not: null } },
      _sum: { feeAmount: true }, _count: { _all: true },
    }),
    prisma.billingPayment.count({ where: { mode, refundStatus: { not: 'none' }, refundedAmount: null, paidAt: { gte: since } } }),
    prisma.billingPayment.count({ where: { mode, status: 'failed', paidAt: { gte: new Date(now.getTime() - 30 * DAY) } } }),
    prisma.billingPayment.count({ where: { mode, disputeStatus: { in: OPEN_DISPUTES } } }),
    prisma.billingEvent.count({ where: { mode, ...needsAttention(now) } }),
  ]);

  const recurring = new Map<string, number>();
  for (const row of renewing) {
    // The provider's own amount wins: older PayHere subscriptions renew at the former price.
    const amount = (row.recurringAmount ?? listPrice(row)) / (row.period === 'year' ? 12 : 1);
    recurring.set(row.currency, (recurring.get(row.currency) ?? 0) + amount * row._count._all);
  }
  const labels = Array.from({ length: PAST_MONTHS }, (_, i) => monthKey(monthStart(PAST_MONTHS - 1 - i, now)));
  const currencies = [...new Set(months.map((row) => row.currency))].sort();
  res.json({
    environment, generatedAt: now.toISOString(),
    users: { total, new30d: new30, free, home: paidTier - homePlus, homePlus, complimentary },
    subscriptions: {
      renewing: renewing.reduce((sum, row) => sum + row._count._all, 0),
      ...Object.fromEntries(states.map(([state, count]) => [state === 'past_due' ? 'pastDue' : state, count])),
    },
    monthlyRecurring: [...recurring].map(([currency, amount]) => ({ currency, amount: Math.round(amount) })),
    revenue: currencies.map((currency) => {
      const rows = months.filter((row) => row.currency === currency);
      const sum = (pick: (row: (typeof rows)[number]) => bigint | null) => rows.reduce((all, row) => all + Number(pick(row) ?? 0), 0);
      return {
        currency, gross: sum((r) => r.gross), refunded: sum((r) => r.refunded), payments: sum((r) => r.paid), failed: sum((r) => r.failed),
        months: labels.map((month) => {
          const row = rows.find((r) => r.month === month);
          return { month, gross: Number(row?.gross ?? 0), refunded: Number(row?.refunded ?? 0), failed: Number(row?.failed ?? 0) };
        }),
      };
    }),
    refundsWithoutAmount: unknownRefunds,
    fees: fees.map((row) => ({ currency: row.settlementCurrency, amount: row._sum.feeAmount ?? 0, payments: row._count._all })),
    alerts: { failedPayments30d: failed30, openDisputes: disputes, webhookEvents: attention },
  });
}

// ---- Subscriptions and payments ---------------------------------------------------------

const subscriptionQuery = z.object({
  environment: environmentSchema, search, page,
  state: z.enum(['all', ...SUBSCRIPTION_STATES]).default('all'),
  plan: z.enum(['all', 'home', 'homePlus']).default('all'),
  provider: z.enum(['all', 'dodo', 'payhere']).default('all'),
});

/** GET /api/admin/billing/subscriptions */
export async function listSubscriptions(req: Request, res: Response) {
  const parsed = subscriptionQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid search or filters' });
  const q = parsed.data;
  const environment = q.environment ?? defaultEnvironment();
  const now = new Date();
  const where: Prisma.ProCheckoutWhereInput = { AND: [
    { mode: { in: modesOf(environment).in.filter((mode) => q.provider === 'all' || providerOf(mode) === q.provider) } },
    q.state === 'all' ? { OR: (['active', 'past_due', 'paused', 'cancelling', 'ended'] as const).map((s) => stateWhere(s, now)) } : stateWhere(q.state, now),
    q.plan === 'all' ? {} : { plan: q.plan },
    q.search ? { OR: [matchesUser(q.search), { subscriptionId: q.search }, { id: q.search }] } : {},
  ] };
  const [rows, total] = await Promise.all([
    prisma.proCheckout.findMany({ where, select: subscriptionSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * PAGE, take: PAGE }),
    prisma.proCheckout.count({ where }),
  ]);
  res.json({ environment, items: rows.map(subscriptionSummary), total, page: q.page, pageSize: PAGE, canManage: isSuperAdminEmail(req.adminEmail) });
}

const colomboDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .transform((value) => new Date(`${value}T00:00:00+05:30`)).refine((date) => Number.isFinite(date.getTime())).optional();
const paymentQuery = z.object({
  environment: environmentSchema, search, page, from: colomboDate, to: colomboDate,
  status: z.enum(['all', 'succeeded', 'failed', 'cancelled', 'pending', 'refunded', 'disputed']).default('all'),
});
const paymentStatus = (status: z.infer<typeof paymentQuery>['status']): Prisma.BillingPaymentWhereInput => {
  switch (status) {
    case 'all': return {};
    case 'pending': return { status: { in: ['processing', 'requires_action'] } };
    case 'refunded': return { refundStatus: { not: 'none' } };
    case 'disputed': return { disputeStatus: { not: null } };
    default: return { status };
  }
};

/** GET /api/admin/billing/payments — `from` and `to` are whole days in Sri Lanka time. */
export async function listPayments(req: Request, res: Response) {
  const parsed = paymentQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid search or filters' });
  const q = parsed.data;
  const environment = q.environment ?? defaultEnvironment();
  const where: Prisma.BillingPaymentWhereInput = { AND: [
    { mode: modesOf(environment) },
    paymentStatus(q.status),
    q.from ? { paidAt: { gte: q.from } } : {},
    q.to ? { paidAt: { lt: new Date(q.to.getTime() + DAY) } } : {},
    q.search ? { OR: [matchesUser(q.search), { providerPaymentId: q.search }, { subscriptionId: q.search }] } : {},
  ] };
  const [rows, total] = await Promise.all([
    prisma.billingPayment.findMany({ where, select: paymentSelect, orderBy: [{ paidAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * PAGE, take: PAGE }),
    prisma.billingPayment.count({ where }),
  ]);
  res.json({ environment, items: rows.map(paymentSummary), total, page: q.page, pageSize: PAGE });
}

/** GET /api/admin/billing/payouts — read from Dodo on request; not stored. */
export async function getPayouts(_req: Request, res: Response) {
  const config = dodoConfig();
  if (!config) return res.json({ available: false, reason: 'not_configured' });
  try {
    const items = (await listPayouts(config)).map((p) => ({
      id: p.payout_id, status: p.status, currency: p.currency, amount: p.amount, fee: p.fee, createdAt: p.created_at,
    }));
    return res.json({ available: true, test: config.test, items });
  } catch (error) {
    return res.json({ available: false, reason: errorCode(error) });
  }
}

// ---- Billing health ---------------------------------------------------------------------

const OPEN_DISPUTES = ['dispute_opened', 'dispute_challenged'];
const ISSUE_LIMIT = 25;

/** Rows that contradict each other or the provider's schedule. Calculated on request. */
async function findIssues(environment: BillingEnvironment, now: Date) {
  const mode = modesOf(environment);
  const select = { id: true, mode: true, subscriptionId: true, paidUntil: true, user: person } as const;
  const lapsed: Prisma.ProCheckoutWhereInput = {
    mode, ...stateWhere('active', now),
    AND: { OR: [{ paidUntil: null }, { paidUntil: { lt: new Date(now.getTime() - DAY) } }] },
  };
  const doubles = await prisma.proCheckout.groupBy({
    by: ['userId'], where: { mode, status: 'ACTIVE' }, _count: { _all: true }, having: { userId: { _count: { gt: 1 } } }, orderBy: { userId: 'asc' }, take: ISSUE_LIMIT,
  });
  // PayHere sandbox access is limited to chosen accounts, so a gap there is not an issue.
  const checked = mode.in.filter((value) => value !== 'sandbox');
  const compare = environment === defaultEnvironment();
  const [unpaid, unrenewed, several, missing, unexplained, disputed] = await Promise.all([
    prisma.proCheckout.findMany({ where: { mode, ...stateWhere('past_due', now) }, select, take: ISSUE_LIMIT, orderBy: { createdAt: 'desc' } }),
    prisma.proCheckout.findMany({ where: lapsed, select, take: ISSUE_LIMIT, orderBy: { createdAt: 'desc' } }),
    prisma.proCheckout.findMany({ where: { mode, status: 'ACTIVE', userId: { in: doubles.map((row) => row.userId) } }, select, orderBy: { userId: 'asc' } }),
    compare ? prisma.$queryRaw<{ id: string }[]>`
      SELECT c.id FROM "ProCheckout" c JOIN "User" u ON u.id = c."userId"
      WHERE c.mode IN (${Prisma.join(checked)}) AND c."paidUntil" > ${now}
        AND (u."proUntil" IS NULL OR u."proUntil" < c."paidUntil"
          OR (c.plan = 'homePlus' AND (u."homePlusUntil" IS NULL OR u."homePlusUntil" < c."paidUntil")))
      ORDER BY c."createdAt" DESC LIMIT ${ISSUE_LIMIT}`.then((rows) =>
        prisma.proCheckout.findMany({ where: { id: { in: rows.map((row) => row.id) } }, select })) : [],
    compare ? prisma.$queryRaw<{ id: string; name: string; email: string; proUntil: Date }[]>`
      SELECT u.id, u.name, u.email, u."proUntil" FROM "User" u
      WHERE u."proUntil" > ${now} AND (u."manualPlanUntil" IS NULL OR u."manualPlanUntil" < u."proUntil")
        AND NOT EXISTS (SELECT 1 FROM "ProCheckout" c WHERE c."userId" = u.id AND c."paidUntil" >= u."proUntil")
      ORDER BY u."proUntil" DESC LIMIT ${ISSUE_LIMIT}` : [],
    prisma.billingPayment.findMany({
      where: { mode, disputeStatus: { in: OPEN_DISPUTES } }, select: { mode: true, providerPaymentId: true, subscriptionId: true, paidAt: true, user: person },
      take: ISSUE_LIMIT, orderBy: { paidAt: 'desc' },
    }),
  ]);
  const fromCheckout = (kind: string) => (row: (typeof unpaid)[number]) => ({
    kind, provider: providerOf(row.mode), checkoutId: row.id, subscriptionId: row.subscriptionId, paymentId: null, user: row.user, date: row.paidUntil, canSync: canSync(row),
  });
  return [
    ...several.map(fromCheckout('several_active')),
    ...missing.map(fromCheckout('access_missing')),
    ...unpaid.map(fromCheckout('renewal_unpaid')),
    ...unrenewed.map(fromCheckout('renewal_missing')),
    ...disputed.map((row) => ({
      kind: 'open_dispute', provider: providerOf(row.mode), checkoutId: null, subscriptionId: row.subscriptionId, paymentId: row.providerPaymentId,
      user: row.user, date: row.paidAt, canSync: false,
    })),
    ...unexplained.map(({ proUntil, ...user }) => ({
      kind: 'access_unexplained', provider: null, checkoutId: null, subscriptionId: null, paymentId: null, user, date: proUntil, canSync: false,
    })),
  ];
}

/** GET /api/admin/billing/health — says which settings exist, never what they contain. */
export async function billingHealth(req: Request, res: Response) {
  const parsed = z.object({ environment: environmentSchema }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid environment' });
  const environment = parsed.data.environment ?? defaultEnvironment();
  const now = new Date();
  const mode = modesOf(environment);
  const dodo = dodoConfig();
  const configured = dodo?.test === (environment === 'test');
  const [issues, attention, last] = await Promise.all([
    findIssues(environment, now),
    prisma.billingEvent.count({ where: { mode, ...needsAttention(now) } }),
    prisma.billingEvent.findFirst({ where: { mode }, orderBy: { receivedAt: 'desc' }, select: { receivedAt: true } }),
  ]);
  res.json({
    environment, canManage: isSuperAdminEmail(req.adminEmail),
    dodo: {
      connected: configured,
      products: configured ? PAID_PLANS.flatMap((plan) => BILLING_PERIODS.filter((period) => dodoProductId(plan, period))).length : 0,
      productsExpected: PAID_PLANS.length * BILLING_PERIODS.length,
    },
    payhere: { connected: !!payHereConfig(environment === 'test' ? 'sandbox' : 'live') },
    lastEventAt: last?.receivedAt ?? null, eventsNeedingAttention: attention, issues,
  });
}

const eventQuery = z.object({
  environment: environmentSchema, page, search,
  status: z.enum(['attention', 'all', 'processed', 'ignored', 'failed']).default('attention'),
});

/** GET /api/admin/billing/events */
export async function listEvents(req: Request, res: Response) {
  const parsed = eventQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid search or filters' });
  const q = parsed.data;
  const environment = q.environment ?? defaultEnvironment();
  const where: Prisma.BillingEventWhereInput = { AND: [
    { mode: modesOf(environment) },
    q.status === 'attention' ? needsAttention() : q.status === 'all' ? {} : { status: q.status.toUpperCase() },
    q.search ? { OR: [{ id: q.search }, { subscriptionId: q.search }, { paymentId: q.search }] } : {},
  ] };
  const [rows, total] = await Promise.all([
    prisma.billingEvent.findMany({ where, orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * PAGE, take: PAGE }),
    prisma.billingEvent.count({ where }),
  ]);
  res.json({
    environment, total, page: q.page, pageSize: PAGE,
    items: rows.map((row) => ({ ...row, provider: providerOf(row.mode), canRetry: row.status === 'FAILED' || row.status === 'RECEIVED' })),
  });
}

const eventKey = z.object({ mode: z.enum(['live', 'sandbox', 'dodo_live', 'dodo_test']), id: z.string().min(1).max(200) });
const withReason = z.object({ reason }).strict();
/** Written before the provider is called, so an attempt that fails is on record too. */
const audit = (req: Request, targetId: string, action: string, why: string, before: Prisma.InputJsonObject) => prisma.$transaction(async (db) => {
  await authorizeChange(req)(db);
  await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail, targetId, action, reason: why, before, after: {} } });
});
const NOT_CONFIGURED = { code: 'provider_not_configured', message: 'This provider is not configured here for this kind of record.' };

/**
 * POST /api/admin/billing/events/:mode/:id/retry — runs the same code as the webhook. It reads
 * the current state from the provider, so it cannot apply something twice or out of order.
 */
export async function retryEvent(req: Request, res: Response) {
  const key = eventKey.safeParse(req.params);
  const body = withReason.safeParse(req.body);
  if (!key.success || !body.success) return res.status(400).json({ message: 'A reason is required' });
  const event = await prisma.billingEvent.findUnique({ where: { mode_id: key.data } });
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (event.status !== 'FAILED' && event.status !== 'RECEIVED') return res.status(409).json({ code: 'already_processed', message: 'This event was already processed.' });
  const dodo = providerOf(event.mode) === 'dodo' ? dodoConfig() : null;
  const payHere = providerOf(event.mode) === 'payhere' ? payHereConfig(event.mode) : null;
  if (dodo ? dodo.mode !== event.mode : !payHere) return res.status(409).json(NOT_CONFIGURED);

  await audit(req, `event:${event.id}`, 'BILLING_EVENT_RETRY', body.data.reason, { type: event.type, status: event.status, errorCode: event.errorCode });
  try {
    await beginEvent(event);
    let outcome: SyncOutcome = 'unmatched';
    if (dodo) outcome = await processDodoEvent(dodo, event, authorizeChange(req));
    else if (payHere && event.checkoutId && event.subscriptionId) {
      await reconcile(payHere, event.checkoutId, event.subscriptionId, authorizeChange(req));
      outcome = 'synced';
    }
    await finishEvent(event, outcome);
    return res.json({ ok: true, outcome });
  } catch (error) {
    if (error instanceof AdminError) throw error; // Undone. The event stays open for another admin.
    await failEvent(event, error);
    return res.status(502).json({ code: errorCode(error), message: 'The event failed again. Nothing was changed.' });
  }
}

/** POST /api/admin/billing/events/:mode/:id/review — takes an event off the attention list. */
export async function reviewEvent(req: Request, res: Response) {
  const key = eventKey.safeParse(req.params);
  const body = withReason.safeParse(req.body);
  if (!key.success || !body.success) return res.status(400).json({ message: 'A reason is required' });
  const authorize = authorizeChange(req);
  const found = await prisma.$transaction(async (db) => {
    await authorize(db);
    const { count } = await db.billingEvent.updateMany({ where: { ...key.data, reviewedAt: null }, data: { reviewedAt: new Date() } });
    if (count) {
      await db.adminAuditLog.create({ data: {
        actorId: req.userId!, actorEmail: req.adminEmail, targetId: `event:${key.data.id}`, action: 'BILLING_EVENT_REVIEW', reason: body.data.reason, before: {}, after: {},
      } });
    }
    return count > 0;
  });
  return found ? res.json({ ok: true }) : res.status(404).json({ message: 'Event not found' });
}

/** POST /api/admin/billing/subscriptions/:id/sync — reads one subscription back from its provider. */
export async function syncCheckout(req: Request, res: Response) {
  const body = withReason.safeParse(req.body);
  if (!body.success) return res.status(400).json({ message: 'A reason is required' });
  const order = await prisma.proCheckout.findUnique({ where: { id: req.params.id } });
  if (!order) return res.status(404).json({ message: 'Subscription not found' });
  if (!canSync(order)) return res.status(409).json(NOT_CONFIGURED);
  await audit(req, order.userId, 'BILLING_SYNC', body.data.reason, {
    subscriptionId: order.subscriptionId, state: subscriptionState(order), paidUntil: order.paidUntil?.toISOString() ?? null,
  });
  try {
    let outcome: SyncOutcome = 'synced';
    const authorize = authorizeChange(req);
    const dodo = dodoConfig();
    if (providerOf(order.mode) === 'payhere') await reconcile(payHereConfig(order.mode)!, order.id, order.subscriptionId!, authorize);
    else if (order.subscriptionId) outcome = await syncSubscription(dodo!, order.subscriptionId, {}, authorize);
    else await settlePending(dodo!, order, false, authorize);
    const row = await prisma.proCheckout.findUniqueOrThrow({ where: { id: order.id }, select: subscriptionSelect });
    return res.json({ outcome, subscription: subscriptionSummary(row) });
  } catch (error) {
    if (error instanceof AdminError) throw error;
    return res.status(502).json({ code: errorCode(error), message: 'The provider could not be read. Nothing was changed.' });
  }
}

const auditQuery = z.object({
  page, search, from: colomboDate, to: colomboDate,
  action: z.string().regex(/^[A-Z_]{1,40}$/).optional(),
});

/** GET /api/admin/audit — `search` matches the admin or the account concerned; dates are Sri Lanka days. */
export async function listAudit(req: Request, res: Response) {
  const parsed = auditQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid search or filters' });
  const q = parsed.data;
  const matches = q.search ? await prisma.user.findMany({
    where: { OR: [{ name: contains(q.search) }, { email: contains(q.search) }] }, select: { id: true }, take: 500,
  }) : [];
  const where: Prisma.AdminAuditLogWhereInput = { AND: [
    q.action ? { action: q.action } : {},
    q.from ? { createdAt: { gte: q.from } } : {},
    q.to ? { createdAt: { lt: new Date(q.to.getTime() + DAY) } } : {},
    q.search ? { OR: [{ actorEmail: contains(q.search) }, { targetId: q.search }, { targetId: { in: matches.map((user) => user.id) } }] } : {},
  ] };
  const [rows, total] = await Promise.all([
    prisma.adminAuditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * PAGE, take: PAGE }),
    prisma.adminAuditLog.count({ where }),
  ]);
  const users = await prisma.user.findMany({ where: { id: { in: rows.flatMap((row) => [row.targetId, row.actorId]) } }, ...person });
  const byId = new Map(users.map((user) => [user.id, user]));
  res.json({
    total, page: q.page, pageSize: PAGE,
    items: rows.map((row) => ({ ...row, actorEmail: row.actorEmail ?? byId.get(row.actorId)?.email ?? null, target: byId.get(row.targetId) ?? null })),
  });
}
