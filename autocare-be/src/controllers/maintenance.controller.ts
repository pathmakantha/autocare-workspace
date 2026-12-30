import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { vehiclePlan } from '../utils/vehiclePlan';
import { boundedString, isoDateSchema, toDate } from '../utils/validation';

export const SERVICE_CATEGORIES = [
  'OIL_CHANGE',
  'TYRES',
  'BRAKES',
  'BATTERY',
  'FULL_SERVICE',
  'REPAIR',
  'AC',
  'WASH',
  'OTHER',
] as const;

// Bounded on every axis: free text has a ceiling, and the numbers have to be finite
// and in a plausible range before they reach the database or the cost analytics that
// sum them up.
export const recordSchema = z.object({
  serviceType: boundedString(60),
  serviceDate: isoDateSchema,
  mileage: z.number().int().nonnegative().max(10_000_000),
  cost: z.number().finite().nonnegative().max(100_000_000),
  notes: z.string().trim().max(2000).optional().default(''),
  garageName: z.string().trim().max(80).optional().nullable(),
  categories: z.array(z.enum(SERVICE_CATEGORIES)).max(SERVICE_CATEGORIES.length).optional(),
});

function serialize(record: any) {
  return { ...record, serviceDate: record.serviceDate.toISOString().split('T')[0] };
}

async function assertOwnsVehicle(vehicleId: string, userId?: string) {
  // userId always comes from the verified token, so another account's vehicle id
  // simply fails to match and is reported as "not found".
  if (!userId) return null;
  return prisma.vehicle.findFirst({ where: { id: vehicleId, userId } });
}

export async function listRecords(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const records = await prisma.maintenanceRecord.findMany({
    where: { vehicleId: vehicle.id },
    orderBy: { serviceDate: 'desc' },
  });
  res.json({ records: records.map(serialize) });
}

export async function createRecord(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const parsed = recordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;
  const record = await prisma.maintenanceRecord.create({
    data: {
      vehicleId: vehicle.id,
      serviceType: d.serviceType,
      serviceDate: toDate(d.serviceDate)!,
      mileage: d.mileage,
      cost: d.cost,
      notes: d.notes,
      garageName: d.garageName || null,
      categories: d.categories ? Array.from(new Set(d.categories)) : [],
    },
  });
  res.status(201).json({ record: serialize(record) });
}

export async function updateRecord(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const existing = await prisma.maintenanceRecord.findFirst({
    where: { id: req.params.recordId, vehicleId: vehicle.id },
  });
  if (!existing) return res.status(404).json({ message: 'Record not found' });

  const parsed = recordSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;
  const record = await prisma.maintenanceRecord.update({
    where: { id: existing.id },
    data: {
      ...(d.serviceType !== undefined && { serviceType: d.serviceType }),
      ...(d.serviceDate !== undefined && { serviceDate: toDate(d.serviceDate)! }),
      ...(d.mileage !== undefined && { mileage: d.mileage }),
      ...(d.cost !== undefined && { cost: d.cost }),
      ...(d.notes !== undefined && { notes: d.notes }),
      ...(d.garageName !== undefined && { garageName: d.garageName || null }),
      ...(d.categories !== undefined && { categories: Array.from(new Set(d.categories)) }),
    },
  });
  res.json({ record: serialize(record) });
}

export async function deleteRecord(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const record = await prisma.maintenanceRecord.findFirst({
    where: { id: req.params.recordId, vehicleId: vehicle.id },
  });
  if (!record) return res.status(404).json({ message: 'Record not found' });

  await prisma.maintenanceRecord.delete({ where: { id: record.id } });
  res.status(204).send();
}

/** GET /api/records — every service record across the signed-in user's vehicles. */
export async function listAllRecords(req: Request, res: Response) {
  const records = await prisma.maintenanceRecord.findMany({
    where: { vehicle: { userId: req.userId }, vehicleId: { in: (await vehiclePlan(req.userId!)).unlocked } },
    orderBy: { serviceDate: 'desc' },
    take: 1000,
  });
  res.json({ records: records.map(serialize) });
}
