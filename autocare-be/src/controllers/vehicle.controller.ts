import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { vehiclePlan } from '../utils/vehiclePlan';
import { attachmentEntitlements, attachmentPolicy } from '../utils/attachmentPolicy';
import { boundedString, optionalIsoDate, parseDataUri, toDate } from '../utils/validation';

// Every field is explicitly bounded. Unbounded text columns let one request store
// arbitrary megabytes, and an unbounded year or mileage produces nonsense that later
// date/statistics code has to defend against.
const vehicleSchema = z.object({
  name: boundedString(60),
  registrationNumber: boundedString(24),
  vehicleType: boundedString(32),
  brand: z.string().trim().max(40).optional().default(''),
  model: z.string().trim().max(40).optional().default(''),
  year: z.number().int().min(1900).max(2100).optional(),
  mileage: z.number().int().nonnegative().max(10_000_000).optional().default(0),
  fuelType: z.enum(['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'OTHER']).optional().nullable(),
  licenseExpiry: optionalIsoDate,
  insuranceExpiry: optionalIsoDate,
  emissionTestExpiry: optionalIsoDate,
  serviceReminderDate: optionalIsoDate,
});

export function serialize(vehicle: any) {
  const fmt = (d: Date | null) => (d ? d.toISOString().split('T')[0] : null);
  return {
    ...vehicle,
    licenseExpiry: fmt(vehicle.licenseExpiry),
    insuranceExpiry: fmt(vehicle.insuranceExpiry),
    emissionTestExpiry: fmt(vehicle.emissionTestExpiry),
    serviceReminderDate: fmt(vehicle.serviceReminderDate),
  };
}

export async function listVehicles(req: Request, res: Response) {
  const vehicles = await prisma.vehicle.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  const [plan, entitlement] = await Promise.all([
    vehiclePlan(req.userId!),
    prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: attachmentEntitlements }),
  ]);
  res.json({
    attachmentPolicy: attachmentPolicy(entitlement),
    plan: plan.pro ? 'family' : 'free',
    planTier: plan.tier, vehicleLimit: plan.limit, planLimits: plan.limits, homePlusUntil: plan.homePlusUntil,
    proUntil: plan.pro ? plan.proUntil : null,
    primaryVehicleId: plan.primaryId ?? null,
    vehicles: vehicles.map((vehicle) => plan.unlocked.includes(vehicle.id)
      ? serialize(vehicle)
      : { id: vehicle.id, name: vehicle.name, vehicleType: vehicle.vehicleType, locked: true }),
  });
}

export async function getVehicle(req: Request, res: Response) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  res.json({ vehicle: serialize(vehicle) });
}

export async function createVehicle(req: Request, res: Response) {
  const parsed = vehicleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;
  const vehicle = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${req.userId!} FOR UPDATE`;
    const plan = await vehiclePlan(req.userId!, db);
    if (plan.ids.length >= plan.limit) return null;
    return db.vehicle.create({
      data: {
        name: d.name,
        registrationNumber: d.registrationNumber,
        vehicleType: d.vehicleType,
        brand: d.brand || '',
        model: d.model || '',
        year: d.year || new Date().getFullYear(),
        mileage: d.mileage ?? 0,
        fuelType: d.fuelType ?? null,
        licenseExpiry: toDate(d.licenseExpiry),
        insuranceExpiry: toDate(d.insuranceExpiry),
        emissionTestExpiry: toDate(d.emissionTestExpiry),
        serviceReminderDate: toDate(d.serviceReminderDate),
        userId: req.userId!,
      },
    });
  });
  if (!vehicle) return res.status(403).json({ code: 'VEHICLE_LIMIT', message: 'Your plan has reached its vehicle limit' });
  res.status(201).json({ vehicle: serialize(vehicle) });
}

export async function updateVehicle(req: Request, res: Response) {
  const existing = await prisma.vehicle.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  const share = existing ? null : await prisma.vehicleShare.findFirst({
    where: { vehicleId: req.params.id, recipientId: req.userId, canEdit: true, recipient: { proUntil: { gt: new Date() } }, vehicle: { user: { proUntil: { gt: new Date() } } } },
    select: { id: true, vehicleId: true },
  });
  const vehicleId = existing?.id ?? share?.vehicleId;
  if (!vehicleId) return res.status(404).json({ message: 'Vehicle not found' });

  const parsed = vehicleSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;
  const vehicle = await prisma.vehicle.update({
    where: {
      id: vehicleId,
      ...(share && {
        shares: { some: { id: share.id, recipientId: req.userId, canEdit: true, recipient: { proUntil: { gt: new Date() } } } },
        user: { proUntil: { gt: new Date() } },
      }),
    },
    data: {
      ...(d.name !== undefined && { name: d.name }),
      ...(d.registrationNumber !== undefined && { registrationNumber: d.registrationNumber }),
      ...(d.vehicleType !== undefined && { vehicleType: d.vehicleType }),
      ...(d.brand !== undefined && { brand: d.brand }),
      ...(d.model !== undefined && { model: d.model }),
      ...(d.year !== undefined && { year: d.year }),
      ...(d.mileage !== undefined && { mileage: d.mileage }),
      ...(d.fuelType !== undefined && { fuelType: d.fuelType }),
      ...(d.licenseExpiry !== undefined && { licenseExpiry: toDate(d.licenseExpiry) }),
      ...(d.insuranceExpiry !== undefined && { insuranceExpiry: toDate(d.insuranceExpiry) }),
      ...(d.emissionTestExpiry !== undefined && { emissionTestExpiry: toDate(d.emissionTestExpiry) }),
      ...(d.serviceReminderDate !== undefined && { serviceReminderDate: toDate(d.serviceReminderDate) }),
    },
  });
  res.json({ vehicle: serialize(vehicle) });
}

export async function deleteVehicle(req: Request, res: Response) {
  const existing = await prisma.vehicle.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) return res.status(404).json({ message: 'Vehicle not found' });
  await prisma.vehicle.delete({ where: { id: existing.id } });
  res.status(204).send();
}

/** Photos are resized to about 640 px on the device; this caps what one row can hold. */
export const MAX_VEHICLE_PHOTO_BYTES = 350 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function setVehiclePhoto(req: Request, res: Response) {
  const existing = await prisma.vehicle.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) return res.status(404).json({ message: 'Vehicle not found' });
  const photo = typeof req.body?.photo === 'string' ? req.body.photo : '';
  const parsed = parseDataUri(photo);
  if (!parsed || !PHOTO_TYPES.includes(parsed.mimeType) || parsed.byteLength > MAX_VEHICLE_PHOTO_BYTES) {
    return res.status(400).json({ message: 'Photo must be a JPEG, PNG or WebP image under 350 KB' });
  }
  const vehicle = await prisma.vehicle.update({ where: { id: existing.id }, data: { photo } });
  res.json({ vehicle: serialize(vehicle) });
}

export async function removeVehiclePhoto(req: Request, res: Response) {
  const existing = await prisma.vehicle.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) return res.status(404).json({ message: 'Vehicle not found' });
  const vehicle = await prisma.vehicle.update({ where: { id: existing.id }, data: { photo: null } });
  res.json({ vehicle: serialize(vehicle) });
}
