import type { Prisma } from '@prisma/client';
import prisma from '../prisma';
import { DEFAULT_PLAN_LIMITS, entitlement, unlockedVehicleIds, type PlanLimits } from './planEntitlement';
export { hasPro } from './planEntitlement';

export async function planLimits(db: Prisma.TransactionClient = prisma): Promise<PlanLimits> {
  const limits: PlanLimits = { ...DEFAULT_PLAN_LIMITS };
  for (const row of await db.planConfig.findMany()) {
    if (row.id === 'free' || row.id === 'home' || row.id === 'homePlus') limits[row.id] = row.vehicleLimit;
  }
  return limits;
}

export async function vehiclePlan(userId: string, db: Prisma.TransactionClient = prisma) {
  const [user, vehicles, limits] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: {
      proUntil: true, homePlusUntil: true, manualPlanUntil: true, vehicleLimitOverride: true, preferences: true,
    } }),
    db.vehicle.findMany({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true } }),
    planLimits(db),
  ]);
  const ids = vehicles.map(({ id }) => id);
  const preferred = (user.preferences as { primaryVehicleId?: string } | null)?.primaryVehicleId;
  const primaryId = preferred && ids.includes(preferred) ? preferred : ids[0];
  const plan = entitlement(user, limits);
  return { ...plan, limits, proUntil: user.proUntil, homePlusUntil: plan.tier === 'homePlus' ? user.homePlusUntil : null,
    primaryId, ids, unlocked: unlockedVehicleIds(ids, primaryId, plan.pro, plan.limit) };
}
