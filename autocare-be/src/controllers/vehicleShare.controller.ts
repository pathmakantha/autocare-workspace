import { renderEmail } from '../utils/emailTemplate';
import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { hasPro, vehiclePlan } from '../utils/vehiclePlan';
import { isMailConfigured, sendMail } from '../utils/mailer';
import { serialize } from './vehicle.controller';

const inviteSchema = z.object({ email: z.string().trim().email().max(254).toLowerCase(), canEdit: z.boolean() });
const hash = (code: string) => createHash('sha256').update(code).digest('hex');
const shareFields = { id: true, email: true, canEdit: true, recipientId: true, expiresAt: true } as const;

// For the owner's garage badges only. Return IDs, not recipient identities.
export async function listOwnedSharingStatus(req: Request, res: Response) {
  if (!req.userId) return res.sendStatus(401);
  const vehicles = await prisma.vehicle.findMany({
    where: {
      userId: req.userId,
      user: { proUntil: { gt: new Date() } },
      shares: { some: { recipientId: { not: null } } },
    },
    select: { id: true },
  });
  res.set('Cache-Control', 'private, no-store');
  res.json({ vehicleIds: vehicles.map(({ id }) => id) });
}

export async function listVehicleShares(req: Request, res: Response) {
  const vehicle = await prisma.vehicle.findFirst({ where: { id: req.params.id, userId: req.userId }, select: { id: true } });
  if (!vehicle) return res.sendStatus(404);
  res.json({ shares: await prisma.vehicleShare.findMany({ where: { vehicleId: vehicle.id }, select: shareFields }) });
}

export async function inviteVehicleShare(req: Request, res: Response) {
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid recipient email and access level' });
  const plan = await vehiclePlan(req.userId!);
  if (!plan.ids.includes(req.params.id)) return res.sendStatus(404);
  if (!plan.pro) return res.status(403).json({ message: 'Vehicle sharing requires RiyaLog Home' });
  const { email, canEdit } = parsed.data;
  const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id: req.params.id }, select: { id: true, user: { select: { email: true } } } });
  if (vehicle.user.email.toLowerCase() === email) return res.status(400).json({ message: 'Use a different email address' });
  const code = randomBytes(24).toString('base64url');
  const key = { vehicleId: vehicle.id, email };
  const invitation = { tokenHash: hash(code), expiresAt: new Date(Date.now() + 7 * 86_400_000) };
  const share = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "Vehicle" WHERE id = ${vehicle.id} FOR UPDATE`;
    const existing = await db.vehicleShare.findUnique({ where: { vehicleId_email: key }, select: shareFields });
    if (existing?.recipientId) return db.vehicleShare.update({ where: { id: existing.id }, data: { canEdit }, select: shareFields });
    return db.vehicleShare.upsert({
      where: { vehicleId_email: key },
      create: { ...key, ...invitation, canEdit },
      update: { ...invitation, canEdit },
      select: shareFields,
    });
  });
  if (share.recipientId) return res.json({ share });
  const delivered = isMailConfigured && await sendMail({
    to: email,
    subject: 'You have a RiyaLog vehicle invitation',
    text: ['Someone has invited you to a vehicle on RiyaLog.', 'Open https://riyalog.com/vehicles and sign in with this email address.', 'Choose Accept invitation and enter this code:', code, 'This code expires after 7 days.'].join('\n\n'),
    html: renderEmail({
      title: 'Vehicle invitation',
      description: 'Sign in with this email address, then choose Accept invitation and enter the code below.',
      preview: 'Someone invited you to a vehicle on RiyaLog.',
      code,
      action: { label: 'Open Vehicles', url: 'https://riyalog.com/vehicles' },
      note: 'This code expires after 7 days.',
    }),
  }).then((result) => result.delivered).catch(() => false);
  res.status(201).json(delivered ? { share, delivered } : { share, delivered, code });
}

export async function revokeVehicleShare(req: Request, res: Response) {
  const { count } = await prisma.vehicleShare.deleteMany({
    where: { id: req.params.shareId, vehicleId: req.params.id, vehicle: { userId: req.userId } },
  });
  return res.sendStatus(count ? 204 : 404);
}

export async function acceptVehicleShare(req: Request, res: Response) {
  const parsed = z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/).safeParse(req.body?.code);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid invitation code' });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { email: true } });
  const tokenHash = hash(parsed.data);
  const now = new Date();
  const { count } = await prisma.vehicleShare.updateMany({
    where: {
      tokenHash, expiresAt: { gt: now }, email: user.email.toLowerCase(), recipientId: null,
      vehicle: { user: { proUntil: { gt: now } } },
    },
    data: { recipientId: req.userId!, tokenHash: null, expiresAt: null },
  });
  if (count) return res.sendStatus(204);
  res.status(404).json({ message: 'Invitation unavailable. Check the code and the email you signed in with.' });
}

export async function listSharedVehicles(req: Request, res: Response) {
  const entries = await prisma.vehicleShare.findMany({
    where: { recipientId: req.userId, vehicle: { user: { proUntil: { gt: new Date() } } } },
    orderBy: [{ vehicle: { name: 'asc' } }, { vehicleId: 'asc' }],
    select: {
      canEdit: true,
      recipient: { select: { proUntil: true } },
      vehicle: { include: { user: { select: { name: true } } } },
    },
  });
  res.json({
    vehicles: entries.map(({ vehicle: { userId, user, ...vehicle }, recipient, canEdit }) => ({
      ...serialize(vehicle),
      ownerName: user.name,
      canEdit: canEdit && hasPro(recipient?.proUntil),
    })),
  });
}
