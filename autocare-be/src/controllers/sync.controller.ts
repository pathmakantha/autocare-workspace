import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { isMailConfigured } from '../utils/mailer';
import { vehiclePlan } from '../utils/vehiclePlan';
import { isoDateSchema, toDate } from '../utils/validation';

/*
 * Things the app used to keep only on the device, now stored with the account so they
 * follow the user to every phone and browser: preferences, fuel fills and Fuel Pass QRs.
 */

const preferencesSchema = z
  .object({
    primaryVehicleId: z.string().max(64).nullable(),
    plan: z.enum(['free', 'family', 'business']),
    region: z.enum(['LK', 'IN', 'RU', 'OTHER']),
    currency: z.enum(['LKR', 'INR', 'RUB', 'USD', 'EUR']),
    distanceUnit: z.enum(['km', 'mi']),
    language: z.enum(['en', 'si', 'ta', 'hi', 'ru']),
    emailReminders: z.boolean(),
    thirtyDays: z.boolean(),
    fourteenDays: z.boolean(),
    sevenDays: z.boolean(),
    oneDay: z.boolean(),
  })
  .partial()
  .strict();

function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message || 'Invalid input';
}

/** GET /api/preferences — null until the account has saved any. */
export async function getPreferences(req: Request, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { preferences: true } });
  const plan = await vehiclePlan(req.userId!);
  res.json({ preferences: user?.preferences ? { ...(user.preferences as object), plan: plan.pro ? 'family' : 'free', primaryVehicleId: plan.primaryId ?? null } : null, emailRemindersAvailable: plan.pro && isMailConfigured && Boolean(process.env.CRON_SECRET) });
}

/** PUT /api/preferences — merges the given keys into what is stored. */
export async function putPreferences(req: Request, res: Response) {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed.error) });
  const userId = req.userId!;
  const preferences = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { preferences: true } });
    const current = (user.preferences as Record<string, unknown> | null) ?? {};
    const { plan: ignoredPlan, primaryVehicleId, ...changes } = parsed.data;
    const plan = await vehiclePlan(userId, db);
    const chosenPrimary = plan.pro && primaryVehicleId && plan.ids.includes(primaryVehicleId) ? primaryVehicleId : plan.primaryId;
    const merged = { ...current, ...changes, plan: plan.pro ? 'family' : 'free', primaryVehicleId: chosenPrimary ?? null };
    await db.user.update({ where: { id: userId }, data: { preferences: merged } });
    return merged;
  });
  res.json({ preferences });
}

const fuelLogSchema = z.object({
  clientId: z.string().trim().min(1).max(64).optional(),
  vehicleId: z.string().max(64),
  date: isoDateSchema,
  fuelType: z.string().trim().min(1).max(40),
  litres: z.number().finite().positive().max(10_000),
  pricePerLitre: z.number().finite().min(0).max(1_000_000),
  odometer: z.number().finite().min(0).max(10_000_000),
});

function serializeLog(l: any) {
  return {
    // The app keeps the id it made the fill with, so local and server copies match.
    id: l.clientId ?? l.id,
    vehicleId: l.vehicleId,
    date: l.date.toISOString().split('T')[0],
    fuelType: l.fuelType,
    litres: l.litres,
    pricePerLitre: l.pricePerLitre,
    odometer: l.odometer,
  };
}

/** GET /api/fuel-logs — every fill across the user's vehicles, newest first. */
export async function listFuelLogs(req: Request, res: Response) {
  const { unlocked } = await vehiclePlan(req.userId!);
  const logs = await prisma.fuelLog.findMany({ where: { userId: req.userId, vehicleId: { in: unlocked } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 2000 });
  res.json({ logs: logs.map(serializeLog) });
}

/** POST /api/fuel-logs — idempotent per clientId, so a retried upload never doubles. */
export async function createFuelLog(req: Request, res: Response) {
  const parsed = fuelLogSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed.error) });
  const { clientId, vehicleId, date, ...rest } = parsed.data;
  if (!(await vehiclePlan(req.userId!)).unlocked.includes(vehicleId)) return res.status(404).json({ message: 'Vehicle not found' });
  const data = { ...rest, vehicleId, date: toDate(date)!, userId: req.userId!, clientId: clientId ?? null };
  const log = clientId
    ? await prisma.fuelLog.upsert({ where: { userId_clientId: { userId: req.userId!, clientId } }, create: data, update: {} })
    : await prisma.fuelLog.create({ data });
  res.status(201).json({ log: serializeLog(log) });
}

/** DELETE /api/fuel-logs/:id — :id is the id the app knows (its own, or the server's). */
export async function deleteFuelLog(req: Request, res: Response) {
  const id = String(req.params.id).slice(0, 64);
  const { unlocked } = await vehiclePlan(req.userId!);
  const { count } = await prisma.fuelLog.deleteMany({ where: { userId: req.userId, vehicleId: { in: unlocked }, OR: [{ id }, { clientId: id }] } });
  if (!count) return res.status(404).json({ message: 'Fuel log not found' });
  res.json({ ok: true });
}

const fuelPassSchema = z.object({
  qr: z.string().min(1).max(4096),
  importedAt: z.string().datetime().optional(),
});

function serializePass(p: any) {
  return { vehicleId: p.vehicleId, qr: p.qr, importedAt: p.importedAt.toISOString() };
}

/** GET /api/fuel-passes */
export async function listFuelPasses(req: Request, res: Response) {
  const { unlocked } = await vehiclePlan(req.userId!);
  const passes = await prisma.fuelPass.findMany({ where: { userId: req.userId, vehicleId: { in: unlocked } } });
  res.json({ passes: passes.map(serializePass) });
}

/** PUT /api/fuel-passes/:vehicleId — sets or replaces that vehicle's QR. */
export async function putFuelPass(req: Request, res: Response) {
  const parsed = fuelPassSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed.error) });
  const vehicleId = String(req.params.vehicleId);
  if (!(await vehiclePlan(req.userId!)).unlocked.includes(vehicleId)) return res.status(404).json({ message: 'Vehicle not found' });
  const importedAt = parsed.data.importedAt ? new Date(parsed.data.importedAt) : new Date();
  const pass = await prisma.fuelPass.upsert({
    where: { vehicleId: vehicleId },
    create: { vehicleId: vehicleId, userId: req.userId!, qr: parsed.data.qr, importedAt },
    update: { qr: parsed.data.qr, importedAt },
  });
  res.json({ pass: serializePass(pass) });
}

/** DELETE /api/fuel-passes/:vehicleId */
export async function deleteFuelPass(req: Request, res: Response) {
  const vehicleId = String(req.params.vehicleId);
  if (!(await vehiclePlan(req.userId!)).unlocked.includes(vehicleId)) return res.status(404).json({ message: 'Vehicle not found' });
  await prisma.fuelPass.deleteMany({ where: { vehicleId, userId: req.userId } });
  res.json({ ok: true });
}
