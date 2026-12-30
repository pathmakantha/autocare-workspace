import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { isStagingDeployment } from '../utils/webOrigin';
import { dodoConfig } from './dodo';

/** ProCheckout.mode values. Test records never appear next to live ones in the admin panel. */
export const ENVIRONMENT_MODES = { live: ['live', 'dodo_live'], test: ['sandbox', 'dodo_test'] } as const;
export type BillingEnvironment = keyof typeof ENVIRONMENT_MODES;
export const environmentSchema = z.enum(['live', 'test']).optional();

/** What this deployment sells in: test on staging, live in production. */
export function defaultEnvironment(): BillingEnvironment {
  return isStagingDeployment() || dodoConfig()?.test ? 'test' : 'live';
}
export const modesOf = (environment: BillingEnvironment) => ({ in: [...ENVIRONMENT_MODES[environment]] });
export const providerOf = (mode: string) => (mode.startsWith('dodo_') ? 'dodo' : 'payhere');
export const isTestMode = (mode: string) => (ENVIRONMENT_MODES.test as readonly string[]).includes(mode);

/** Statuses in which the provider could not collect the last renewal. */
const UNPAID = ['past_due', 'on_hold'];

/**
 * Subscriptions that count as future income: the provider will charge again and the last period
 * was paid. Free trials, paused, unpaid and ending ones are left out. A day's grace covers a renewal that is
 * being processed. Listed by what is allowed, so a status added by a provider does not count.
 */
export const renewingWhere = (now = new Date()): Prisma.ProCheckoutWhereInput => ({
  status: 'ACTIVE', cancelAtPeriodEnd: false, trialEndsAt: null, paidUntil: { gt: new Date(now.getTime() - 86_400_000) },
  OR: [{ providerStatus: null }, { providerStatus: 'active' }],
});

export const SUBSCRIPTION_STATES = ['active', 'past_due', 'paused', 'cancelling', 'ended', 'pending'] as const;
export type SubscriptionState = (typeof SUBSCRIPTION_STATES)[number];

type StateInput = { status: string; providerStatus: string | null; paidUntil: Date | null };

/** One word for a checkout's situation, the same for Dodo Payments and PayHere. */
export function subscriptionState({ status, providerStatus, paidUntil }: StateInput, now = new Date()): SubscriptionState {
  if (status === 'PENDING') return 'pending';
  if (status === 'ACTIVE') {
    if (UNPAID.includes(providerStatus ?? '')) return 'past_due';
    return providerStatus === 'paused' ? 'paused' : 'active';
  }
  return paidUntil && paidUntil > now ? 'cancelling' : 'ended';
}

/** The same rules as subscriptionState, as a database filter. */
export function stateWhere(state: SubscriptionState, now = new Date()): Prisma.ProCheckoutWhereInput {
  switch (state) {
    case 'pending': return { status: 'PENDING' };
    case 'past_due': return { status: 'ACTIVE', providerStatus: { in: UNPAID } };
    case 'paused': return { status: 'ACTIVE', providerStatus: 'paused' };
    // Spelled out because NOT IN never matches a missing value in SQL.
    case 'active': return { status: 'ACTIVE', OR: [{ providerStatus: null }, { providerStatus: { notIn: [...UNPAID, 'paused'] } }] };
    case 'cancelling': return { status: 'STOPPED', paidUntil: { gt: now } };
    // Checkouts that were abandoned before anything was bought are not subscriptions.
    case 'ended': return { status: 'STOPPED', AND: [
      { OR: [{ paidUntil: null }, { paidUntil: { lte: now } }] },
      { OR: [{ paidUntil: { not: null } }, { subscriptionId: { not: null } }] },
    ] };
  }
}
