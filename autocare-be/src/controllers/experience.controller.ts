import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { authorizeChange } from '../admin/authority';
import { isSuperAdminEmail } from '../utils/admin';

const defaults = { onboardingEnabled: true, checklistEnabled: true, trialEnabled: false, trialDays: 30 };
const settings = z.object({
  onboardingEnabled: z.boolean(), checklistEnabled: z.boolean(), trialEnabled: z.boolean(),
  trialDays: z.number().int().min(1).max(90), reason: z.string().trim().min(3).max(500),
}).strict();

const trialFields = { trialClaimedAt: true, trialEndsAt: true, proUntil: true, suspendedAt: true, vehicleLimitOverride: true } as const;
const openCheckout = (userId: string) => ({ userId, OR: [{ status: 'ACTIVE' },
  { status: 'PENDING', createdAt: { gt: new Date(Date.now() - 45 * 60_000) } }, { paidUntil: { gt: new Date() } }] });

/** Free accounts only, once. A vehicle limit set by an admin would be lost when the trial ends, so those accounts keep it instead. */
function canClaim(user: { trialClaimedAt: Date | null; proUntil: Date | null; suspendedAt: Date | null; vehicleLimitOverride: number | null }, checkout: unknown, now: Date) {
  return !user.trialClaimedAt && !user.suspendedAt && user.vehicleLimitOverride === null && !checkout && !(user.proUntil && user.proUntil > now);
}

async function config() {
  const row = await prisma.experienceConfig.findUnique({ where: { id: 'main' } });
  return row ? { onboardingEnabled: row.onboardingEnabled, checklistEnabled: row.checklistEnabled,
    trialEnabled: row.trialEnabled, trialDays: row.trialDays } : defaults;
}

export async function experience(req: Request, res: Response) {
  const [settings, user, checkout] = await Promise.all([
    config(),
    prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: trialFields }),
    prisma.proCheckout.findFirst({ where: openCheckout(req.userId!), select: { id: true } }),
  ]);
  const now = new Date();
  res.set('Cache-Control', 'no-store');
  res.json({ ...settings, trialAvailable: settings.trialEnabled && canClaim(user, checkout, now),
    // Not shown once an admin has replaced the trial with other access.
    trialUntil: user.trialEndsAt && user.trialEndsAt > now && user.proUntil?.getTime() === user.trialEndsAt.getTime() ? user.trialEndsAt : null });
}

export async function claimTrial(req: Request, res: Response) {
  const result = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${req.userId} FOR UPDATE`;
    await db.$queryRaw`SELECT pg_advisory_xact_lock(289129)::text`;
    const [settings, user, checkout] = await Promise.all([
      db.experienceConfig.findUnique({ where: { id: 'main' } }),
      db.user.findUniqueOrThrow({ where: { id: req.userId }, select: trialFields }),
      db.proCheckout.findFirst({ where: openCheckout(req.userId!), select: { id: true } }),
    ]);
    const enabled = settings?.trialEnabled ?? defaults.trialEnabled;
    const days = settings?.trialDays ?? defaults.trialDays;
    const now = new Date();
    if (!enabled || !canClaim(user, checkout, now)) return null;
    const until = new Date(now.getTime() + days * 86_400_000);
    await db.user.update({ where: { id: req.userId }, data: {
      trialClaimedAt: now, trialEndsAt: until, proUntil: until, manualPlanUntil: until, manualBillingPeriod: null,
    } });
    return until;
  });
  if (!result) return res.status(409).json({ message: 'Trial is unavailable for this account' });
  res.set('Cache-Control', 'no-store');
  res.json({ trialUntil: result });
}

export async function adminExperience(req: Request, res: Response) {
  const [settings, actor, claimed, active] = await Promise.all([
    config(), prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } }),
    prisma.user.count({ where: { trialClaimedAt: { not: null } } }),
    prisma.user.count({ where: { trialEndsAt: { gt: new Date() }, proUntil: { gt: new Date() } } }),
  ]);
  res.json({ ...settings, claimed, active, canManage: isSuperAdminEmail(actor?.email) });
}

export async function updateAdminExperience(req: Request, res: Response) {
  const parsed = settings.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid experience settings' });
  const { reason, ...next } = parsed.data;
  const authorize = authorizeChange(req);
  await prisma.$transaction(async (db) => {
    await authorize(db);
    await db.$queryRaw`SELECT pg_advisory_xact_lock(289129)::text`;
    const before = await db.experienceConfig.findUnique({ where: { id: 'main' } });
    await db.experienceConfig.upsert({ where: { id: 'main' }, create: { id: 'main', ...next }, update: next });
    await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail,
      targetId: 'experience:main', action: 'EXPERIENCE_CONFIG', reason,
      before: before ? { onboardingEnabled: before.onboardingEnabled, checklistEnabled: before.checklistEnabled,
        trialEnabled: before.trialEnabled, trialDays: before.trialDays } : defaults, after: next } });
  });
  res.json({ ok: true });
}
