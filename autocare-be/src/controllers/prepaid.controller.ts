import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { checkoutHash, validNotification } from '../billing/payhere';
import { expiry, offers, stagingBilling, type Offer } from '../billing/prepaid';
import { billing, callback } from './proCheckout.controller';

const site = 'https://stag.riyalog.com';
const notify = 'https://riyalog-staging-api.vercel.app/api/billing/lite/notify';
const ttl = 45 * 60 * 1000;
const sku = z.enum(['homeMonth', 'homeYear', 'plusMonth', 'plusYear']);
const orderSchema = z.object({ offer: sku, billing: billing.optional() }).strict();

function config() {
  if (!stagingBilling()) return null;
  const merchantId = process.env.PAYHERE_SANDBOX_MERCHANT_ID;
  const secret = process.env.PAYHERE_SANDBOX_MERCHANT_SECRET;
  if (merchantId && secret) return { merchantId, secret, prefix: 'lite-sandbox-v1:' };
  if (!merchantId && !secret && process.env.RIYALOG_LITE_SIMULATION === '1') {
    return { merchantId: '', secret: '', prefix: 'lite-sim-v1:' };
  }
  return null;
}

/** Whether PayHere may call `/lite/notify`: only with sandbox credentials on staging. */
export const prepaidCallbackEnabled = () => Boolean(config()?.secret);

export async function prepaidStatus(req: Request, res: Response) {
  const cfg = config();
  res.set('Cache-Control', 'private, no-store');
  if (!cfg) return res.json({ available: false });
  const history = await prisma.proCheckout.findMany({
    where: { userId: req.userId!, mode: { startsWith: cfg.prefix } },
    orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, mode: true, status: true, createdAt: true, paidUntil: true },
  });
  const orders = history.map(({ mode, ...order }) => {
    const offer = sku.parse(mode.slice(cfg.prefix.length));
    const expired = order.status === 'PENDING' && order.createdAt.getTime() <= Date.now() - ttl;
    return { ...order, offer, amount: offers[offer].amount, status: expired ? 'EXPIRED' : order.status };
  });
  res.json({ available: true, simulation: !cfg.secret, orders });
}

export async function startPrepaid(req: Request, res: Response) {
  const cfg = config();
  if (!cfg) return res.sendStatus(404);
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success || (cfg.secret && !parsed.data.billing)) return res.sendStatus(400);
  const { offer, billing: details } = parsed.data;
  const price = offers[offer];
  const userId = req.userId!;
  const result = await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, proUntil: true } });
    if (user.proUntil && user.proUntil.getTime() > Date.now()) return null;
    const pending = await db.proCheckout.findFirst({
      where: { userId, status: 'PENDING', createdAt: { gt: new Date(Date.now() - ttl) } },
    });
    if (pending) return null;
    const order = await db.proCheckout.create({ data: { userId, mode: cfg.prefix + offer } });
    return { id: order.id, email: user.email };
  });
  if (!result) return res.status(409).json({ message: 'A plan or checkout is already in progress.' });
  res.set('Cache-Control', 'no-store');
  if (!cfg.secret || !details) return res.status(201).json({ simulation: true, id: result.id });
  res.status(201).json({
    action: 'https://sandbox.payhere.lk/pay/checkout',
    fields: {
      merchant_id: cfg.merchantId, order_id: result.id, currency: 'LKR', amount: price.amount,
      items: price.title + ' (' + price.months + ' months)',
      hash: checkoutHash(cfg, result.id, price.amount),
      return_url: site + '/profile/plan?lite=returned',
      cancel_url: site + '/profile/plan?lite=cancelled',
      notify_url: notify,
      first_name: details.firstName, last_name: details.lastName, phone: details.phone,
      email: result.email, address: details.address, city: details.city, country: 'Sri Lanka',
    },
  });
}

// Every checkout is prepaid. A browser redirect is never proof of payment.
async function applyResult(id: string, mode: string, userId: string, offer: Offer, code: string) {
  await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const order = await db.proCheckout.findFirst({ where: { id, mode, userId } });
    if (!order || code === '0') return;
    if (code === '-3') {
      if (order.status === 'PAID' && order.paidUntil) {
        await db.user.updateMany({ where: { id: userId, proUntil: order.paidUntil },
          data: { proUntil: null, ...(offers[offer].plus && { homePlusUntil: null }) } });
      }
      await db.proCheckout.update({ where: { id }, data: { status: 'REVERSED', paidUntil: null } });
      return;
    }
    if (order.status !== 'PENDING') return;
    if (code !== '2') {
      await db.proCheckout.update({ where: { id }, data: { status: code === '-1' ? 'CANCELLED' : 'FAILED' } });
      return;
    }
    const now = new Date();
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { proUntil: true } });
    if (now.getTime() - order.createdAt.getTime() >= ttl || (user.proUntil && user.proUntil > now)) {
      await db.proCheckout.update({ where: { id }, data: { status: 'REVIEW' } });
      return;
    }
    const paidUntil = expiry(now, offers[offer].months);
    await db.user.update({ where: { id: userId }, data: {
      proUntil: paidUntil, homePlusUntil: offers[offer].plus ? paidUntil : null,
    } });
    await db.proCheckout.update({ where: { id }, data: { status: 'PAID', paidUntil } });
  });
}

export async function prepaidNotify(req: Request, res: Response) {
  const cfg = config();
  if (!cfg?.secret) return res.sendStatus(404);
  const parsed = callback.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const d = parsed.data;
  if (d.merchant_id !== cfg.merchantId || !validNotification(cfg, d.order_id, d.payhere_amount,
    d.payhere_currency, d.status_code, d.md5sig)) return res.sendStatus(403);
  const order = await prisma.proCheckout.findFirst({ where: { id: d.order_id, mode: { startsWith: cfg.prefix } } });
  if (!order) return res.sendStatus(404);
  const offer = sku.parse(order.mode.slice(cfg.prefix.length));
  if (offers[offer].amount !== d.payhere_amount) return res.sendStatus(403);
  await applyResult(order.id, order.mode, order.userId, offer, d.status_code);
  res.sendStatus(200);
}

export async function simulatePrepaid(req: Request, res: Response) {
  const cfg = config();
  if (!cfg || cfg.secret) return res.sendStatus(404);
  const parsed = z.object({ id: z.string().uuid(), code: z.enum(['2', '-1', '-2']) }).safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const order = await prisma.proCheckout.findFirst({
    where: { id: parsed.data.id, userId: req.userId!, mode: { startsWith: cfg.prefix } },
  });
  if (!order) return res.sendStatus(404);
  await applyResult(order.id, order.mode, order.userId, sku.parse(order.mode.slice(cfg.prefix.length)), parsed.data.code);
  res.sendStatus(204);
}
