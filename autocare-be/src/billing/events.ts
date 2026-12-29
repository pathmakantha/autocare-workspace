import type { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import prisma from '../prisma';
import { DodoError } from './dodo';

/** The result of reading one subscription back from its provider. */
export type SyncOutcome =
  | 'synced'
  | 'unmatched' // Not a RiyaLog checkout, or its account was deleted.
  | 'subscription_mismatch' // Customer, product or checkout differs; no access was given.
  | 'second_subscription' // The checkout is already tied to another subscription.
  | 'duplicate_subscription'; // The account had a renewing one; the new one will not renew.

export interface BillingEventRef {
  mode: string;
  id: string;
  type: string;
  checkoutId?: string | null;
  subscriptionId?: string | null;
  paymentId?: string | null;
}
type Key = Pick<BillingEventRef, 'mode' | 'id'>;
const where = ({ mode, id }: Key) => ({ mode_id: { mode, id } });
const short = (value: string | null | undefined) => value?.slice(0, 200) ?? null;

export async function alreadyHandled(key: Key) {
  const event = await prisma.billingEvent.findUnique({ where: where(key), select: { status: true } });
  return event?.status === 'PROCESSED' || event?.status === 'IGNORED';
}

/** Written before the work starts, so that a crash halfway stays visible as RECEIVED. */
export async function beginEvent(event: BillingEventRef) {
  await prisma.billingEvent.upsert({
    where: where(event),
    create: {
      mode: event.mode, id: event.id, type: event.type, status: 'RECEIVED', processedAt: null, attempts: 0,
      checkoutId: short(event.checkoutId), subscriptionId: short(event.subscriptionId), paymentId: short(event.paymentId),
    },
    update: {},
  });
  // A concurrent delivery may already have finished after the caller checked.
  await prisma.billingEvent.updateMany({
    where: { mode: event.mode, id: event.id, status: { notIn: ['PROCESSED', 'IGNORED'] } },
    data: { status: 'RECEIVED', attempts: { increment: 1 }, lastAttemptAt: new Date() },
  });
}

export async function finishEvent(key: Key, outcome: SyncOutcome) {
  const issue = outcome === 'synced' || outcome === 'unmatched' ? null : outcome;
  await prisma.billingEvent.update({ where: where(key), data: {
    status: outcome === 'unmatched' ? 'IGNORED' : 'PROCESSED', issue, errorCode: null, processedAt: new Date(),
  } });
}

export async function failEvent(key: Key, error: unknown) {
  const data = { status: 'FAILED', errorCode: errorCode(error), reviewedAt: null };
  // The same delivery can arrive twice at once. A success is never overwritten by the other's failure.
  await prisma.billingEvent.updateMany({ where: { mode: key.mode, id: key.id, status: { notIn: ['PROCESSED', 'IGNORED'] } }, data })
    .catch(() => console.error('[billing] A failed event could not be recorded'));
}

/** A short code that is safe to store and show. Messages can repeat provider or customer data. */
export function errorCode(error: unknown) {
  if (error instanceof DodoError) return `provider_${error.status}`;
  if (error instanceof ZodError) return 'unexpected_response';
  const { name = '', message = '' } = (error ?? {}) as Error;
  if (name === 'TimeoutError' || name === 'AbortError') return 'provider_timeout';
  if (name.startsWith('PrismaClient')) return 'database';
  if (message.startsWith('PayHere') || message.startsWith('Conflicting PayHere')) return 'payhere_rejected';
  return error instanceof TypeError && message === 'fetch failed' ? 'provider_unreachable' : 'internal';
}

/** Failed, stuck halfway, or processed with something for a person to look at. */
export function needsAttention(now = new Date()): Prisma.BillingEventWhereInput {
  return {
    reviewedAt: null,
    OR: [
      { status: 'FAILED' },
      { status: 'RECEIVED', lastAttemptAt: { lt: new Date(now.getTime() - 5 * 60_000) } },
      { issue: { not: null } },
    ],
  };
}
