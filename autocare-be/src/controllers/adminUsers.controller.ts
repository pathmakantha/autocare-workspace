import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../prisma';
import { authorizeChange } from '../admin/authority';
import { isAdminEmail, isSuperAdminEmail } from '../utils/admin';
import { DEFAULT_PLAN_LIMITS, entitlement, type PlanLimits } from '../utils/planEntitlement';
import { planLimits } from '../utils/vehiclePlan';
import { sendMail } from '../utils/mailer';
import { issuePasswordResetCode } from './password.controller';
import { defaultEnvironment, environmentSchema, modesOf, stateWhere, type BillingEnvironment } from '../billing/environment';
import { recentPayments, recentSubscriptions } from './adminBilling.controller';
import { PLAN_PRICES, type PlanCurrency } from '../billing/plans';

const tiers = z.enum(['free', 'home', 'homePlus']);
const reason = z.string().trim().min(3).max(500);
const maxLimit = z.number().int().min(1).max(100);
const billingWhere = (now: Date): Prisma.ProCheckoutWhereInput => ({
  OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: new Date(now.getTime() - 45 * 60_000) } }, { paidUntil: { gt: now } }],
});
const userSelect = (now: Date) => ({
  id: true, name: true, email: true, phone: true, createdAt: true, updatedAt: true,
  proUntil: true, homePlusUntil: true, manualPlanUntil: true, manualBillingPeriod: true,
  vehicleLimitOverride: true, suspendedAt: true,
  _count: { select: { vehicles: true } },
  proCheckouts: { where: billingWhere(now), select: { status: true }, take: 1 },
} as const);
type SelectedUser = Prisma.UserGetPayload<{ select: ReturnType<typeof userSelect> }>;

/**
 * Future access that no grant explains. Paid time from before checkouts were recorded has no
 * ProCheckout row, only these dates, so it must be treated as paid until someone proves otherwise.
 */
function unrecordedAccess(user: Pick<SelectedUser, 'proUntil' | 'homePlusUntil' | 'manualPlanUntil'>, now = new Date()) {
  const until = Math.max(user.proUntil?.getTime() ?? 0, user.homePlusUntil?.getTime() ?? 0);
  return until > now.getTime() && until > (user.manualPlanUntil?.getTime() ?? 0);
}

function userSummary(user: SelectedUser, limits: PlanLimits) {
  const { tier, limit } = entitlement(user, limits);
  const unrecorded = !user.proCheckouts.length && unrecordedAccess(user);
  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone, createdAt: user.createdAt,
    updatedAt: user.updatedAt, suspendedAt: user.suspendedAt, plan: tier,
    expiresAt: tier === 'free' ? null : tier === 'homePlus' ? user.homePlusUntil : user.proUntil,
    vehicleCount: user._count.vehicles, vehicleLimit: limit, limitOverride: user.vehicleLimitOverride,
    complimentary: !!user.manualPlanUntil && user.manualPlanUntil > new Date(),
    billingPeriod: user.manualPlanUntil && user.manualPlanUntil > new Date() ? user.manualBillingPeriod : null,
    billingProtected: user.proCheckouts.length > 0 || unrecorded, unrecordedAccess: unrecorded, isAdmin: isAdminEmail(user.email),
  };
}

/** The admin site has no use for phone numbers, so they are not sent to it. The app's panel still gets them. */
const forClient = (req: Request, summary: ReturnType<typeof userSummary>) => (req.adminSessionId ? { ...summary, phone: undefined } : summary);

function snapshot(user: SelectedUser, limits: PlanLimits) {
  const s = userSummary(user, limits);
  return { plan: s.plan, expiresAt: s.expiresAt?.toISOString() ?? null,
    vehicleLimit: s.vehicleLimit, limitOverride: s.limitOverride, complimentary: s.complimentary,
    billingPeriod: s.billingPeriod, suspendedAt: s.suspendedAt?.toISOString() ?? null };
}

const querySchema = z.object({
  search: z.string().trim().max(100).default(''),
  status: z.enum(['all', 'active', 'suspended']).default('all'),
  plan: z.enum(['all', 'free', 'home', 'homePlus']).default('all'),
  subscription: z.enum(['all', 'active', 'past_due', 'cancelling', 'complimentary', 'none']).default('all'),
  since: z.enum(['all', '7', '30', '90']).default('all'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export async function listAdminUsers(req: Request, res: Response) {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid search or filters' });
  const { search, status, plan, subscription, since, page } = parsed.data;
  const now = new Date();
  const conditions: Prisma.UserWhereInput[] = [];
  if (search) conditions.push({ OR: ['name', 'email', 'phone'].map((key) => ({ [key]: { contains: search, mode: 'insensitive' } })) });
  if (status !== 'all') conditions.push({ suspendedAt: status === 'active' ? null : { not: null } });
  if (since !== 'all') conditions.push({ createdAt: { gte: new Date(now.getTime() - Number(since) * 86_400_000) } });
  const free = { OR: [{ proUntil: null }, { proUntil: { lte: now } }] };
  const paid = { proUntil: { gt: now } };
  const plus = { homePlusUntil: { gt: now } };
  if (plan === 'free') conditions.push(free);
  if (plan === 'home') conditions.push(paid, { OR: [{ homePlusUntil: null }, { homePlusUntil: { lte: now } }] });
  if (plan === 'homePlus') conditions.push(paid, plus);
  const mode = modesOf(defaultEnvironment());
  if (subscription === 'complimentary') conditions.push({ manualPlanUntil: { gt: now } });
  else if (subscription === 'none') conditions.push({ proCheckouts: { none: { mode, OR: [{ status: 'ACTIVE' }, { paidUntil: { gt: now } }] } } });
  else if (subscription !== 'all') conditions.push({ proCheckouts: { some: { mode, ...stateWhere(subscription, now) } } });
  const where: Prisma.UserWhereInput = { AND: conditions };
  const [users, total, limits, all, suspended, paidCount, actor] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect(now), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
    prisma.user.count({ where }), planLimits(), prisma.user.count(),
    prisma.user.count({ where: { suspendedAt: { not: null } } }), prisma.user.count({ where: paid }),
    prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } }),
  ]);
  res.json({ users: users.map((user) => forClient(req, userSummary(user, limits))), total, page, pageSize: 20,
    counts: { all, active: all - suspended, suspended, paid: paidCount }, canManage: isSuperAdminEmail(actor?.email) });
}

export async function getAdminUser(req: Request, res: Response) {
  const parsed = z.object({ environment: environmentSchema }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid environment' });
  // The app's panel does not choose one and marks test records itself, so it gets both.
  const environments: BillingEnvironment[] = parsed.data.environment ? [parsed.data.environment] : req.adminSessionId ? [defaultEnvironment()] : ['live', 'test'];
  const now = new Date();
  const [user, limits, history] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.params.id }, select: {
      ...userSelect(now), vehicles: { select: { id: true, name: true, registrationNumber: true, brand: true, model: true }, take: 100, orderBy: { createdAt: 'desc' } },
      // payment metadata only, never gateway secrets or payment credentials
    } }),
    planLimits(),
    prisma.adminAuditLog.findMany({ where: { targetId: req.params.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const [subscriptions, payments] = await Promise.all([recentSubscriptions(user.id, environments), recentPayments(user.id, environments)]);
  if (req.adminSessionId) { // The admin site needs the vehicle count only, not phone numbers or registrations.
    return res.json({ environment: environments[0], user: forClient(req, userSummary(user, limits)), history, subscriptions, payments, canManage: isSuperAdminEmail(req.adminEmail) });
  }
  // `billing` is what app versions before the billing tabs read.
  const billing = (await Promise.all(environments.map((environment) => prisma.proCheckout.findMany({
    where: { userId: user.id, mode: modesOf(environment) }, select: { id: true, status: true, mode: true, plan: true, period: true, currency: true, paidUntil: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 25,
  })))).flat().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  res.json({ user: userSummary(user, limits), vehicles: user.vehicles, history, billing, subscriptions, payments, canManage: isSuperAdminEmail(req.adminEmail) });
}

const changeSchema = z.object({
  plan: tiers, billingPeriod: z.enum(['monthly', 'yearly', 'custom']).nullable(),
  expiresAt: z.string().datetime().nullable(), limitOverride: maxLimit.nullable(),
  reason, notify: z.boolean().default(false), expectedUpdatedAt: z.string().datetime(),
}).strict().superRefine((data, ctx) => {
  if (data.plan === 'free' && (data.expiresAt || data.billingPeriod)) ctx.addIssue({ code: 'custom', message: 'Free plans do not expire' });
  if (data.plan !== 'free' && (!data.expiresAt || !data.billingPeriod || Date.parse(data.expiresAt) <= Date.now())) ctx.addIssue({ code: 'custom', message: 'Paid-tier grants require a future expiry and term' });
});

export async function changeAdminUserPlan(req: Request, res: Response) {
  const parsed = changeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const input = parsed.data;
  const authorize = authorizeChange(req);
  const result = await prisma.$transaction(async (db) => {
    const now = new Date();
    await authorize(db, [req.params.id]);
    const current = await db.user.findUnique({ where: { id: req.params.id }, select: userSelect(now) });
    if (!current) return { error: 'User not found', status: 404 } as const;
    if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) return { code: 'stale', error: 'Account changed. Reload before editing.', status: 409 } as const;
    // Read after the account lock: starting a checkout and recording a payment take the same lock.
    if (current.proCheckouts.length) return { code: 'billing_active', error: 'This account has active billing, a pending checkout or paid coverage. Manage billing separately before changing access.', status: 409 } as const;
    if (unrecordedAccess(current, now)) return { code: 'unrecorded_access', error: 'This account has access that no recorded payment or grant explains. It may be paid, so it cannot be changed here.', status: 409 } as const;
    const config = await db.planConfig.findUnique({ where: { id: input.plan } });
    if (config && !config.manualGrantsEnabled && input.plan !== 'free') return { code: 'grants_disabled', error: 'Manual grants for this plan are disabled', status: 409 } as const;
    const expiry = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiry && expiry <= now) return { error: 'Expiry must be in the future', status: 400 } as const;
    const limits = await planLimits(db);
    const updated = await db.user.update({ where: { id: current.id }, data: {
      proUntil: expiry, homePlusUntil: input.plan === 'homePlus' ? expiry : null,
      manualPlanUntil: expiry, manualBillingPeriod: input.billingPeriod, vehicleLimitOverride: input.limitOverride,
    }, select: userSelect(now) });
    await db.adminAuditLog.create({ data: {
      actorId: req.userId!, actorEmail: req.adminEmail, targetId: current.id, action: 'PLAN_CHANGE', reason: input.reason,
      before: snapshot(current, limits), after: snapshot(updated, limits),
    } });
    return { user: userSummary(updated, limits) };
  });
  if ('error' in result) return res.status(result.status ?? 500).json({ code: 'code' in result ? result.code : undefined, message: result.error });
  let notified = false;
  if (input.notify) {
    const label = { free: 'Free', home: 'RiyaLog Home', homePlus: 'RiyaLog Home Plus' }[input.plan];
    notified = (await sendMail({ to: result.user.email, subject: 'Your RiyaLog plan was updated',
      text: `Your access is now ${label} (vehicle limit: ${result.user.vehicleLimit}). ${input.expiresAt ? 'Access expires on ' + input.expiresAt + '. ' : ''}No payment was initiated by this change.`,
    }).catch(() => ({ delivered: false }))).delivered;
  }
  res.json({ user: forClient(req, result.user), notified });
}

const statusSchema = z.object({ suspended: z.boolean(), reason, expectedUpdatedAt: z.string().datetime() }).strict();
export async function changeAdminUserStatus(req: Request, res: Response) {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const input = parsed.data;
  const authorize = authorizeChange(req);
  const result = await prisma.$transaction(async (db) => {
    const now = new Date();
    await authorize(db, [req.params.id]);
    const user = await db.user.findUnique({ where: { id: req.params.id }, select: userSelect(now) });
    if (!user) return { error: 'User not found', status: 404 } as const;
    if (isAdminEmail(user.email)) return { error: 'Admin accounts cannot be suspended or reactivated here', status: 403 } as const;
    if (user.updatedAt.toISOString() !== input.expectedUpdatedAt) return { code: 'stale', error: 'Account changed. Reload before editing.', status: 409 } as const;
    if (!!user.suspendedAt === input.suspended) return { error: 'Account already has this status', status: 409 } as const;
    const limits = await planLimits(db);
    const updated = await db.user.update({ where: { id: user.id }, data: { suspendedAt: input.suspended ? now : null, tokenVersion: { increment: 1 } }, select: userSelect(now) });
    await db.passwordResetCode.deleteMany({ where: { userId: user.id } });
    await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail, targetId: user.id, action: input.suspended ? 'SUSPEND' : 'REACTIVATE',
      reason: input.reason, before: snapshot(user, limits), after: snapshot(updated, limits) } });
    return { user: userSummary(updated, limits) };
  });
  if ('error' in result) return res.status(result.status ?? 500).json({ code: 'code' in result ? result.code : undefined, message: result.error });
  res.json({ user: forClient(req, result.user) });
}

export async function adminPasswordReset(req: Request, res: Response) {
  const parsed = z.object({ reason }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'A reason is required' });
  const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true, email: true, suspendedAt: true } });
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.suspendedAt || isAdminEmail(user.email)) return res.status(403).json({ message: 'Password reset is unavailable for this account' });
  // Record the request before delivery; never store the OTP in admin history.
  const authorize = authorizeChange(req);
  await prisma.$transaction(async (db) => {
    await authorize(db);
    await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail, targetId: user.id, action: 'PASSWORD_RESET_REQUEST', reason: parsed.data.reason, before: {}, after: {} } });
  });
  const result = await issuePasswordResetCode(user.id, user.email, authorize);
  if (result !== 'sent') return res.status(result === 'cooldown' ? 429 : 503).json({ message: result === 'cooldown' ? 'Wait before requesting another reset' : 'Email could not be delivered' });
  res.json({ sent: true });
}

export async function listAdminPlans(req: Request, res: Response) {
  const [rows, actor] = await Promise.all([prisma.planConfig.findMany(), prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } })]);
  res.json({ plans: Object.entries(DEFAULT_PLAN_LIMITS).map(([id, limit]) => ({
    id, vehicleLimit: rows.find((r) => r.id === id)?.vehicleLimit ?? limit,
    manualGrantsEnabled: rows.find((r) => r.id === id)?.manualGrantsEnabled ?? true,
    billing: id === 'home' || id === 'homePlus'
      ? (Object.keys(PLAN_PRICES) as PlanCurrency[]).map((currency) => {
        const { month, year } = PLAN_PRICES[currency][id];
        const text = (price: number) => price.toLocaleString('en', { minimumFractionDigits: Number.isInteger(price) ? 0 : 2 });
        return `${currency} ${text(month)}/month or ${text(year)}/year`;
      }).join(' · ') : 'Free',
  })), canManage: isSuperAdminEmail(actor?.email) });
}

export async function updateAdminPlan(req: Request, res: Response) {
  const id = tiers.safeParse(req.params.id);
  const parsed = z.object({ vehicleLimit: maxLimit, manualGrantsEnabled: z.boolean(), reason }).strict().safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ message: 'Invalid plan settings' });
  const { vehicleLimit, manualGrantsEnabled, reason: why } = parsed.data;
  if (id.data === 'free' && !manualGrantsEnabled) return res.status(400).json({ message: 'Free must remain available' });
  const authorize = authorizeChange(req);
  await prisma.$transaction(async (db) => {
    await authorize(db);
    await db.$queryRaw`SELECT id FROM "PlanConfig" WHERE id = ${id.data} FOR UPDATE`;
    const before = await db.planConfig.findUnique({ where: { id: id.data } });
    await db.planConfig.upsert({ where: { id: id.data }, create: { id: id.data, vehicleLimit, manualGrantsEnabled }, update: { vehicleLimit, manualGrantsEnabled } });
    await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail, targetId: 'plan:' + id.data, action: 'PLAN_CONFIG', reason: why,
      before: { vehicleLimit: before?.vehicleLimit ?? DEFAULT_PLAN_LIMITS[id.data], manualGrantsEnabled: before?.manualGrantsEnabled ?? true },
      after: { vehicleLimit, manualGrantsEnabled } } });
  });
  res.json({ ok: true });
}
