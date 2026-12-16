import type { Prisma } from '@prisma/client';
import prisma from '../prisma';

export const PRO_VEHICLE_LIMIT = 3;

export function hasPro(proUntil: Date | null | undefined) {
  return Boolean(proUntil && proUntil.getTime() > Date.now());
}

export async function vehiclePlan(userId: string, db: Prisma.TransactionClient = prisma) {
  const [user, vehicles] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { proUntil: true, homePlusUntil: true, preferences: true } }),
    db.vehicle.findMany({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true } }),
  ]);
  const ids = vehicles.map(({ id }) => id);
  const preferred = (user.preferences as { primaryVehicleId?: string } | null)?.primaryVehicleId;
  const primaryId = preferred && ids.includes(preferred) ? preferred : ids[0];
  const pro = hasPro(user.proUntil);
  return { pro, proUntil: user.proUntil, primaryId, ids, unlocked: pro ? ids : ids.filter((id) => id === primaryId), limit: pro && hasPro(user.homePlusUntil) ? 10 : pro ? PRO_VEHICLE_LIMIT : 1 };
}
