import prisma from '../prisma';

/**
 * Looks a vehicle up by id *and* owner. userId always comes from the verified token, so
 * another account's vehicle id simply fails to match and is reported as "not found"
 * rather than "forbidden" (which would confirm the id exists).
 */
export async function findOwnedVehicle(vehicleId: string, userId?: string) {
  if (!userId) return null;
  return prisma.vehicle.findFirst({ where: { id: vehicleId, userId } });
}
