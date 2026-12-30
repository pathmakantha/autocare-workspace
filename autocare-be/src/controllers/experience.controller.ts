import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { authorizeChange } from '../admin/authority';
import { buyerCountry, currencyFor, planPrice } from '../billing/plans';
import {
  canStartTrial, experienceSettings, lockTrialSettings, TRIAL_PERIOD, TRIAL_PLAN, trialAccessUntil, trialDefaults, trialOnSale, trialUserFields,
} from '../billing/trial';
import { isSuperAdminEmail } from '../utils/admin';

const settings = z.object({
  onboardingEnabled: z.boolean(), checklistEnabled: z.boolean(), trialEnabled: z.boolean(),
  trialDays: z.number().int().min(1).max(90), reason: z.string().trim().min(3).max(500),
}).strict();

/** What the Home screen needs: its settings, and the free trial if this account can start one. */
export async function experience(req: Request, res: Response) {
  const [settings, user, renewing] = await Promise.all([
    experienceSettings(),
    prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: trialUserFields }),
    prisma.proCheckout.findFirst({ where: { userId: req.userId, status: 'ACTIVE', trialEndsAt: { gt: new Date() } }, select: { id: true } }),
  ]);
  const currency = currencyFor(buyerCountry(req));
  res.set('Cache-Control', 'no-store');
  res.json({ ...settings,
    trialAvailable: settings.trialEnabled && trialOnSale() && await canStartTrial(prisma, req.userId!, user),
    trialPrice: { currency, amount: planPrice(currency, TRIAL_PLAN, TRIAL_PERIOD) },
    trialUntil: trialAccessUntil(user), trialRenews: !!renewing });
}

export async function adminExperience(req: Request, res: Response) {
  const [settings, actor, claimed, active] = await Promise.all([
    experienceSettings(), prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } }),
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
    await lockTrialSettings(db);
    const before = await db.experienceConfig.findUnique({ where: { id: 'main' } });
    await db.experienceConfig.upsert({ where: { id: 'main' }, create: { id: 'main', ...next }, update: next });
    await db.adminAuditLog.create({ data: { actorId: req.userId!, actorEmail: req.adminEmail,
      targetId: 'experience:main', action: 'EXPERIENCE_CONFIG', reason,
      before: before ? { onboardingEnabled: before.onboardingEnabled, checklistEnabled: before.checklistEnabled,
        trialEnabled: before.trialEnabled, trialDays: before.trialDays } : trialDefaults, after: next } });
  });
  res.json({ ok: true });
}
