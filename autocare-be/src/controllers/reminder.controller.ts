import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { vehiclePlan } from '../utils/vehiclePlan';
import { findOwnedVehicle } from '../utils/ownership';
import { boundedString, optionalIsoDate, toDate } from '../utils/validation';

const TRIGGER_TYPES = ['DATE', 'MILEAGE', 'BOTH'] as const;

const baseSchema = z.object({
  title: boundedString(80),
  triggerType: z.enum(TRIGGER_TYPES),
  dueDate: optionalIsoDate,
  dueMileage: z.number().int().nonnegative().max(10_000_000).optional().nullable(),
  notifyDaysBefore: z.number().int().min(0).max(365).optional().nullable(),
  notifyKmBefore: z.number().int().min(0).max(100_000).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  completed: z.boolean().optional(),
});

/** A reminder must carry the inputs its own trigger type depends on. */
function checkTrigger(d: { triggerType?: string; dueDate?: string | null; dueMileage?: number | null }) {
  if ((d.triggerType === 'DATE' || d.triggerType === 'BOTH') && !d.dueDate) return 'A due date is required';
  if ((d.triggerType === 'MILEAGE' || d.triggerType === 'BOTH') && (d.dueMileage === undefined || d.dueMileage === null)) {
    return 'A due mileage is required';
  }
  return null;
}

function serialize(r: any) {
  const fmt = (d: Date | null) => (d ? d.toISOString().split('T')[0] : null);
  return {
    id: r.id,
    vehicleId: r.vehicleId,
    title: r.title,
    triggerType: r.triggerType,
    dueDate: fmt(r.dueDate),
    dueMileage: r.dueMileage,
    notifyDaysBefore: r.notifyDaysBefore,
    notifyKmBefore: r.notifyKmBefore,
    notes: r.notes,
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

/** GET /api/reminders — every reminder across the signed-in user's vehicles. */
export async function listAllReminders(req: Request, res: Response) {
  const reminders = await prisma.reminder.findMany({
    where: { userId: req.userId, vehicleId: { in: (await vehiclePlan(req.userId!)).unlocked } },
    orderBy: [{ completedAt: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ reminders: reminders.map(serialize) });
}

export async function createReminder(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const parsed = baseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  const d = parsed.data;
  const triggerError = checkTrigger(d);
  if (triggerError) return res.status(400).json({ message: triggerError });

  const reminder = await prisma.reminder.create({
    data: {
      vehicleId: vehicle.id,
      userId: req.userId!,
      title: d.title,
      triggerType: d.triggerType,
      // Only keep the inputs the chosen trigger uses, so a DATE reminder never fires on
      // a stale mileage left over from an earlier edit.
      dueDate: d.triggerType === 'MILEAGE' ? null : toDate(d.dueDate),
      dueMileage: d.triggerType === 'DATE' ? null : d.dueMileage ?? null,
      notifyDaysBefore: d.notifyDaysBefore ?? null,
      notifyKmBefore: d.notifyKmBefore ?? null,
      notes: d.notes || null,
      completedAt: d.completed ? new Date() : null,
    },
  });
  res.status(201).json({ reminder: serialize(reminder) });
}

export async function updateReminder(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  const existing = await prisma.reminder.findFirst({ where: { id: req.params.reminderId, vehicleId: vehicle.id } });
  if (!existing) return res.status(404).json({ message: 'Reminder not found' });

  const parsed = baseSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  const d = parsed.data;

  const merged = {
    triggerType: d.triggerType ?? existing.triggerType,
    dueDate: d.dueDate !== undefined ? d.dueDate : existing.dueDate?.toISOString(),
    dueMileage: d.dueMileage !== undefined ? d.dueMileage : existing.dueMileage,
  };
  const triggerError = checkTrigger(merged);
  if (triggerError) return res.status(400).json({ message: triggerError });

  const reminder = await prisma.reminder.update({
    where: { id: existing.id },
    data: {
      ...(d.title !== undefined && { title: d.title }),
      triggerType: merged.triggerType,
      dueDate: merged.triggerType === 'MILEAGE' ? null : toDate(merged.dueDate),
      dueMileage: merged.triggerType === 'DATE' ? null : merged.dueMileage ?? null,
      ...(d.notifyDaysBefore !== undefined && { notifyDaysBefore: d.notifyDaysBefore }),
      ...(d.notifyKmBefore !== undefined && { notifyKmBefore: d.notifyKmBefore }),
      ...(d.notes !== undefined && { notes: d.notes || null }),
      ...(d.completed !== undefined && { completedAt: d.completed ? new Date() : null }),
    },
  });
  res.json({ reminder: serialize(reminder) });
}

export async function deleteReminder(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  const existing = await prisma.reminder.findFirst({ where: { id: req.params.reminderId, vehicleId: vehicle.id } });
  if (!existing) return res.status(404).json({ message: 'Reminder not found' });
  await prisma.reminder.delete({ where: { id: existing.id } });
  res.status(204).send();
}
