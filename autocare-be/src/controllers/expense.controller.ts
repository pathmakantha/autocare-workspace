import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { vehiclePlan } from '../utils/vehiclePlan';
import { findOwnedVehicle } from '../utils/ownership';
import { isoDateSchema, toDate } from '../utils/validation';

export const EXPENSE_CATEGORIES = ['FUEL', 'INSURANCE', 'LICENCE', 'REPAIR', 'PARKING', 'WASH', 'OTHER'] as const;

const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.number().finite().positive().max(100_000_000),
  date: isoDateSchema,
  title: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

function serialize(e: any) {
  return {
    id: e.id,
    vehicleId: e.vehicleId,
    category: e.category,
    amount: e.amount,
    date: e.date.toISOString().split('T')[0],
    title: e.title,
    notes: e.notes,
    createdAt: e.createdAt.toISOString(),
  };
}

/** GET /api/expenses — every expense across the signed-in user's vehicles, newest first. */
export async function listAllExpenses(req: Request, res: Response) {
  const expenses = await prisma.expense.findMany({
    where: { userId: req.userId, vehicleId: { in: (await vehiclePlan(req.userId!)).unlocked } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: 1000,
  });
  res.json({ expenses: expenses.map(serialize) });
}

export async function createExpense(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  const d = parsed.data;
  const expense = await prisma.expense.create({
    data: {
      vehicleId: vehicle.id,
      userId: req.userId!,
      category: d.category,
      amount: d.amount,
      date: toDate(d.date)!,
      title: d.title || null,
      notes: d.notes || null,
    },
  });
  res.status(201).json({ expense: serialize(expense) });
}

export async function updateExpense(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  const existing = await prisma.expense.findFirst({ where: { id: req.params.expenseId, vehicleId: vehicle.id } });
  if (!existing) return res.status(404).json({ message: 'Expense not found' });
  const parsed = expenseSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  const d = parsed.data;
  const expense = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      ...(d.category !== undefined && { category: d.category }),
      ...(d.amount !== undefined && { amount: d.amount }),
      ...(d.date !== undefined && { date: toDate(d.date)! }),
      ...(d.title !== undefined && { title: d.title || null }),
      ...(d.notes !== undefined && { notes: d.notes || null }),
    },
  });
  res.json({ expense: serialize(expense) });
}

export async function deleteExpense(req: Request, res: Response) {
  const vehicle = await findOwnedVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
  const existing = await prisma.expense.findFirst({ where: { id: req.params.expenseId, vehicleId: vehicle.id } });
  if (!existing) return res.status(404).json({ message: 'Expense not found' });
  await prisma.expense.delete({ where: { id: existing.id } });
  res.status(204).send();
}
