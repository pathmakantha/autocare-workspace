import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import type { Authorize } from '../admin/authority';
import {
  checkoutHash, isProAmount, merchantRequest, paidCoverage, payHereConfig, PRO_AMOUNT, PRO_CURRENCY,
  PRO_RECURRENCE, validNotification, type PayHereConfig,
} from '../billing/payhere';
import { beginEvent, failEvent, finishEvent } from '../billing/events';
import { recordPayHerePayments } from '../billing/ledger';

const site = 'https://riyalog.com';
const api = 'https://autocare-be.vercel.app/api';
const checkoutWindow = 45 * 60_000;
export const billing = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{9,20}$/),
  address: z.string().trim().min(3).max(180),
  city: z.string().trim().min(2).max(80),
});
export const callback = z.object({
  merchant_id: z.string().max(40),
  order_id: z.string().uuid(),
  subscription_id: z.string().regex(/^\d{1,16}$/).optional(),
  payment_id: z.string().regex(/^\d{1,20}$/).optional().catch(undefined),
  payhere_amount: z.string().regex(/^\d{1,8}\.\d\d$/),
  payhere_currency: z.literal(PRO_CURRENCY),
  status_code: z.enum(['2', '0', '-1', '-2', '-3']),
  md5sig: z.string().max(32),
});
const subscriptionState = z.object({
  order_id: z.string(), amount: z.coerce.number(), currency: z.string(), status: z.string(), recurring: z.string(),
});

function canStart(config: PayHereConfig | null, email: string) {
  if (!config) return false;
  return config.mode === 'live' || (process.env.PAYHERE_SANDBOX_TEST_EMAILS ?? '')
    .split(',').map((value) => value.trim().toLowerCase()).includes(email.toLowerCase());
}

const pendingSince = () => new Date(Date.now() - checkoutWindow);

/** `authorize` is set when an admin asked for it, and checks them again inside the transaction. */
export async function reconcile(config: PayHereConfig, orderId: string, subscriptionId: string, authorize?: Authorize) {
  const subscription = subscriptionState.parse(await merchantRequest(config, `/${subscriptionId}`));
  if (subscription.order_id !== orderId || subscription.currency !== PRO_CURRENCY || !isProAmount(subscription.amount) ||
      !/^charged every (?:1 )?month(?:\s|$)/i.test(subscription.recurring)) {
    throw new Error('PayHere subscription does not match the order');
  }
  const payments = await merchantRequest(config, `/${subscriptionId}/payments`);
  const until = paidCoverage(orderId, payments);
  await prisma.$transaction(async (db) => {
    const order = await db.proCheckout.findUniqueOrThrow({ where: { id: orderId } });
    await authorize?.(db, [order.userId]);
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${order.userId} FOR UPDATE`;
    const current = await db.proCheckout.findUniqueOrThrow({ where: { id: orderId } });
    if (current.subscriptionId && current.subscriptionId !== subscriptionId) throw new Error('Conflicting PayHere subscription');
    const user = await db.user.findUniqueOrThrow({ where: { id: order.userId }, select: { id: true, proUntil: true, email: true } });
    const currentTime = user.proUntil?.getTime() ?? 0;
    const priorBilling = await db.proCheckout.aggregate({
      where: { userId: user.id, mode: config.mode },
      _max: { paidUntil: true },
    });
    const active = subscription.status === 'ACTIVE';
    await db.proCheckout.update({ where: { id: orderId }, data: {
      subscriptionId,
      providerStatus: subscription.status.toLowerCase().slice(0, 40),
      recurringAmount: Math.round(subscription.amount * 100),
      syncedAt: new Date(),
      paidUntil: until,
      status: current.status === 'STOPPED' ? 'STOPPED' : active ? 'ACTIVE' : 'STOPPED',
    } });
    await recordPayHerePayments(db, current, subscriptionId, payments);
    // Sandbox entitlement is available only to explicitly approved test accounts.
    if (!canStart(config, user.email)) return;
    const nextBilling = await db.proCheckout.aggregate({
      where: { userId: user.id, mode: config.mode },
      _max: { paidUntil: true },
    });
    const previous = priorBilling._max.paidUntil?.getTime() ?? 0;
    const next = nextBilling._max.paidUntil?.getTime() ?? 0;
    if (currentTime !== previous && currentTime > next) return;
    if (currentTime !== next) {
      await db.user.update({ where: { id: user.id }, data: { proUntil: next ? new Date(next) : null } });
    }
  });
}

export async function proCheckoutStatus(req: Request, res: Response) {
  const config = payHereConfig(process.env.PAYHERE_CHECKOUT_MODE);
  if (!config) return res.json({ available: false, amount: PRO_AMOUNT, currency: PRO_CURRENCY });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { email: true, proUntil: true, manualPlanUntil: true } });
  if (!canStart(config, user.email)) return res.json({ available: false, amount: PRO_AMOUNT, currency: PRO_CURRENCY });
  const order = await prisma.proCheckout.findFirst({
    where: { userId: req.userId, mode: config.mode }, orderBy: { createdAt: 'desc' },
  });
  res.json({
    available: true, sandbox: config.mode === 'sandbox', amount: PRO_AMOUNT, currency: PRO_CURRENCY,
    active: order?.status === 'ACTIVE',
    pending: order?.status === 'PENDING' && order.createdAt > pendingSince(),
    covered: order?.status === 'STOPPED' && !!order.paidUntil && order.paidUntil.getTime() > Date.now(),
    paidUntil: user.proUntil,
    complimentary: Boolean(user.manualPlanUntil && user.manualPlanUntil > new Date()),
  });
}

export async function startProCheckout(req: Request, res: Response) {
  const config = payHereConfig(process.env.PAYHERE_CHECKOUT_MODE);
  if (!config) return res.status(503).json({ message: 'RiyaLog Home checkout is unavailable' });
  const parsed = billing.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Check your billing name, phone and address' });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { id: true, email: true } });
  if (!canStart(config, user.email)) return res.status(503).json({ message: 'RiyaLog Home checkout is unavailable' });
  const order = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const currentUser = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { manualPlanUntil: true, suspendedAt: true } });
    if (currentUser.suspendedAt || (currentUser.manualPlanUntil && currentUser.manualPlanUntil > new Date())) return null;
    const existing = await db.proCheckout.findFirst({
      where: { userId: user.id, mode: { in: [config.mode, config.mode === 'live' ? 'dodo_live' : 'dodo_test'] }, OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: pendingSince() } }, { paidUntil: { gt: new Date() } }] },
      select: { id: true },
    });
    if (existing) return null;
    return db.proCheckout.create({ data: { userId: user.id, mode: config.mode } });
  });
  if (!order) return res.status(409).json({ message: 'An existing subscription, complimentary plan or pending checkout already exists' });
  const b = parsed.data;
  res.set('Cache-Control', 'no-store').status(201).json({
    action: `${config.host}/pay/checkout`,
    fields: {
      merchant_id: config.merchantId, order_id: order.id, items: 'RiyaLog Home',
      amount: PRO_AMOUNT, currency: PRO_CURRENCY, recurrence: PRO_RECURRENCE, duration: 'Forever',
      hash: checkoutHash(config, order.id),
      return_url: `${site}/profile/plan?payment=returned`,
      cancel_url: `${site}/profile/plan?payment=cancelled`,
      notify_url: `${api}/billing/payhere/${config.mode}/notify`,
      first_name: b.firstName, last_name: b.lastName, email: user.email, phone: b.phone,
      address: b.address, city: b.city, country: 'Sri Lanka',
    },
  });
}

export async function payHereNotify(req: Request, res: Response) {
  const config = payHereConfig(req.params.mode);
  const result = callback.safeParse(req.body);
  if (!config || !result.success) return res.sendStatus(400);
  const data = result.data;
  if (data.merchant_id !== config.merchantId || !isProAmount(Number(data.payhere_amount)) ||
      !validNotification(config, data.order_id, data.payhere_amount, data.payhere_currency, data.status_code, data.md5sig)) {
    return res.sendStatus(403);
  }
  const order = await prisma.proCheckout.findFirst({ where: { id: data.order_id, mode: config.mode } });
  if (!order) return res.sendStatus(404);
  const subscriptionId = order.subscriptionId ?? data.subscription_id;
  if (!subscriptionId) return res.sendStatus(204);
  // Cross-check unsigned fields and payment history with PayHere over its merchant API.
  // Repeats are safe: they only read the same state again.
  const event = {
    mode: config.mode, id: `${order.id}:${data.payment_id ?? '-'}:${data.status_code}`, type: `payhere.${data.status_code}`,
    checkoutId: order.id, subscriptionId, paymentId: data.payment_id,
  };
  try {
    await beginEvent(event);
    await reconcile(config, order.id, subscriptionId);
    await finishEvent(event, 'synced');
    return res.sendStatus(204);
  } catch (error) {
    await failEvent(event, error);
    return res.sendStatus(503);
  }
}

export async function cancelProCheckout(req: Request, res: Response) {
  const order = await prisma.proCheckout.findFirst({
    where: { userId: req.userId, mode: { in: ['live', 'sandbox'] }, status: 'ACTIVE', subscriptionId: { not: null } },
    orderBy: { createdAt: 'desc' },
  });
  if (!order?.subscriptionId) return res.sendStatus(404);
  const config = payHereConfig(order.mode);
  if (!config) return res.status(503).json({ message: 'RiyaLog Home billing management is unavailable' });
  try {
    await merchantRequest(config, '/cancel', { subscription_id: order.subscriptionId });
  } catch {
    const current = await merchantRequest(config, `/${order.subscriptionId}`).catch(() => null);
    const status = subscriptionState.safeParse(current);
    if (!status.success || !['CANCELLED', 'COMPLETED', 'FAILED'].includes(status.data.status)) return res.sendStatus(503);
  }
  await prisma.proCheckout.updateMany({ where: { id: order.id, userId: req.userId }, data: { status: 'STOPPED' } });
  res.sendStatus(204);
}
