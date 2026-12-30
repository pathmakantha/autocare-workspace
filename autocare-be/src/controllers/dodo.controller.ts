import type { Request, Response } from 'express';
import type { Prisma, ProCheckout } from '@prisma/client';
import { z } from 'zod';
import prisma from '../prisma';
import type { Authorize } from '../admin/authority';
import { recordFailedPayment, recordIntent, untracked } from '../billing/checkoutIntents';
import {
  CHECKOUT_ID_KEY, changeSubscriptionPlan, createCheckoutSession, createCustomer, dodoConfig, DodoError, dodoProductId, expireCheckoutSession,
  getCheckoutSession, getPayment, freeTrialUntil, getSubscription, isDodoCheckoutUrl, listPayments, paidCurrency, paidUntil, PENDING_WINDOW_MS, productMatches,
  stopRenewal, resumeRenewal, cancelScheduledPlan, validWebhook, wasCharged, type DodoConfig,
} from '../billing/dodo';
import {
  BILLING_PERIODS, buyerCountry, currencyFor, PAID_PLANS, PLAN_PRICES, planPrice, type BillingPeriod, type PaidPlan, type PlanCurrency,
} from '../billing/plans';
import { alreadyHandled, beginEvent, failEvent, finishEvent, type BillingEventRef, type SyncOutcome } from '../billing/events';
import { recordDodoPayments } from '../billing/ledger';
import {
  canStartTrial, experienceSettings, lockTrialSettings, TRIAL_PERIOD, TRIAL_PLAN, trialAccessUntil, trialOnSale, trialUserFields,
} from '../billing/trial';
import { phoneSchema } from '../utils/phone';
import { webOrigin } from '../utils/webOrigin';

/** The app's URL scheme (autocare-fe/app.json). */
const NATIVE_PLAN_URL = 'autocare://profile/plan';
/** Statuses in which Dodo may charge the card again. */
const RENEWING = ['active', 'past_due', 'on_hold', 'paused'];

const unavailable = { message: 'Checkout is unavailable right now' };
const later = (a: Date | null, b: Date | null) => (!a ? b : !b ? a : a > b ? a : b);
const report = (message: string, checkoutId: string) => console.error(`[dodo] ${message} (checkout ${checkoutId})`);

/**
 * Moves an access date along with Dodo coverage. It only ever extends access, except when
 * the current date came from Dodo itself and that payment has since been fully refunded.
 */
function nextAccess(current: Date | null, before: Date | null, after: Date | null) {
  if (after && (!current || after > current)) return after;
  if (current && before && current.getTime() === before.getTime()) return after;
  return current;
}

async function coverage(db: Prisma.TransactionClient, userId: string, mode: string) {
  const rows = await db.proCheckout.groupBy({ by: ['plan'], where: { userId, mode }, _max: { paidUntil: true } });
  const plus = rows.find((row) => row.plan === 'homePlus')?._max.paidUntil ?? null;
  return { plus, any: rows.reduce<Date | null>((max, row) => later(max, row._max.paidUntil), null) };
}

type Hints = { paymentId?: string | null; checkoutId?: unknown; sessionId?: string | null };

async function findCheckout(mode: string, subscriptionId: string, hints: Hints) {
  const bound = await prisma.proCheckout.findUnique({ where: { mode_subscriptionId: { mode, subscriptionId } }, select: { id: true } });
  if (bound) return bound;
  if (typeof hints.checkoutId === 'string') {
    const named = await prisma.proCheckout.findFirst({ where: { id: hints.checkoutId, mode }, select: { id: true } });
    if (named) return named;
  }
  return hints.sessionId
    ? prisma.proCheckout.findFirst({ where: { checkoutSessionId: hints.sessionId, mode }, select: { id: true } })
    : null;
}

/**
 * Brings one subscription in line with what Dodo reports right now. Webhooks only say that
 * something changed; the state is always read back from the API, while holding a lock on the
 * checkout. That makes repeated, late and out-of-order events harmless. `authorize` is set when
 * an admin asked for it: it runs after the provider was read, so its locks are held briefly, and
 * a refusal undoes everything here.
 */
export async function syncSubscription(config: DodoConfig, subscriptionId: string, hints: Hints = {}, authorize?: Authorize): Promise<SyncOutcome> {
  let found = await findCheckout(config.mode, subscriptionId, hints);
  if (!found) {
    // Subscription events may omit checkout metadata. Dodo's payment detail can
    // identify the original checkout session even when the subscription cannot.
    const payments = await listPayments(config, subscriptionId);
    for (const payment of payments) {
      if (payment.subscription_id !== subscriptionId) continue;
      found = await findCheckout(config.mode, subscriptionId, {
        checkoutId: payment.metadata?.[CHECKOUT_ID_KEY], sessionId: payment.checkout_session_id,
      });
      if (found) break;
    }
  }
  if (!found) return 'unmatched'; // Not a RiyaLog checkout, or its account was deleted.

  const result = await prisma.$transaction(async (db): Promise<{ outcome: SyncOutcome; duplicate?: { orderId: string; status: string } }> => {
    await db.$queryRaw`SELECT id FROM "ProCheckout" WHERE id = ${found.id} FOR UPDATE`;
    const order = await db.proCheckout.findUnique({ where: { id: found.id } });
    if (!order) return { outcome: 'unmatched' };

    const [subscription, payments, hinted] = await Promise.all([
      getSubscription(config, subscriptionId),
      listPayments(config, subscriptionId),
      hints.paymentId ? getPayment(config, hints.paymentId) : null,
    ]);
    if (hinted) {
      const listed = payments.findIndex((p) => p.payment_id === hinted.payment_id);
      if (listed < 0) payments.push(hinted);
      else payments[listed] = { ...payments[listed], ...hinted };
    }

    // A changed product is accepted only for a change requested by this account,
    // and only after the provider proves payment for the change.
    const changeMatches = !!order.changeProductId && subscription.product_id === order.changeProductId;
    const changePaid = changeMatches && (order.changePlan === 'homePlus' || order.changePaymentId
      ? payments.some(p => p.payment_id === order.changePaymentId && p.subscription_id === subscriptionId &&
          p.customer.customer_id === order.customerId && p.status === 'succeeded' && p.total_amount > 0 && p.refund_status !== 'full')
      : !!order.changeEffectiveAt && !!paidUntil(payments, subscriptionId, order.customerId ?? '') &&
          paidUntil(payments, subscriptionId, order.customerId ?? '')! > order.changeEffectiveAt);
    const namedCheckout = subscription.metadata?.[CHECKOUT_ID_KEY];
    if (subscription.subscription_id !== subscriptionId || !order.customerId || subscription.customer.customer_id !== order.customerId ||
        (subscription.product_id !== order.productId && !changePaid) || subscription.quantity !== 1 ||
        (namedCheckout !== undefined && namedCheckout !== order.id)) {
      report('Subscription does not match its checkout; no access granted', order.id);
      return { outcome: 'subscription_mismatch' };
    }

    // An event's checkout hint alone cannot bind an unrelated subscription.
    // Verify the link against data read directly from Dodo before the first binding.
    const checkoutMatches = namedCheckout === order.id || payments.some((p) =>
      p.subscription_id === subscriptionId && p.customer.customer_id === order.customerId &&
      ((!!order.checkoutSessionId && p.checkout_session_id === order.checkoutSessionId) ||
       p.metadata?.[CHECKOUT_ID_KEY] === order.id));
    if (order.subscriptionId !== subscriptionId && !checkoutMatches) {
      // The session status can prove the link even if neither object includes
      // metadata or checkout_session_id. Require its payment to belong to this subscription.
      const session = order.checkoutSessionId ? await getCheckoutSession(config, order.checkoutSessionId) : null;
      const linked = session?.payment_id && payments.some((p) =>
        p.payment_id === session.payment_id && p.subscription_id === subscriptionId &&
        p.customer.customer_id === order.customerId);
      if (!linked) {
        report('Subscription is not linked to the checkout; no access granted', order.id);
        return { outcome: 'subscription_mismatch' };
      }
    }

    await recordDodoPayments(db, config, order, payments.filter((p) => p.customer.customer_id === order.customerId), hinted?.payment_id);
    await authorize?.(db, [order.userId]);

    const paid = paidUntil(payments, subscriptionId, order.customerId);
    const currency = paidCurrency(payments, subscriptionId, order.customerId);
    const charged = wasCharged(payments, subscriptionId, order.customerId);
    const trialEnd = freeTrialUntil(order, subscription, charged);
    // The first charge replaces what is left of the trial.
    const trialOver = !!order.trialEndsAt && charged;
    const renewing = RENEWING.includes(subscription.status);
    const rebinding = order.subscriptionId !== subscriptionId;
    // A declined first attempt leaves a dead subscription behind. Leave the checkout open for the next attempt.
    if (rebinding && !paid && !renewing) return { outcome: 'synced' };
    if (rebinding && order.subscriptionId && (order.paidUntil || order.status === 'ACTIVE')) {
      report('Checkout already has another subscription; review it in the Dodo dashboard', order.id);
      return { outcome: 'second_subscription' };
    }

    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${order.userId} FOR UPDATE`;
    const user = await db.user.findUniqueOrThrow({ where: { id: order.userId }, select: { proUntil: true, homePlusUntil: true, trialClaimedAt: true, trialEndsAt: true } });
    const before = await coverage(db, order.userId, config.mode);
    const refunded = payments.some((p) => p.refund_status === 'full');
    const renews = renewing && !subscription.cancel_at_next_billing_date;
    const other = renews && await db.proCheckout.findFirst({
      where: { userId: order.userId, mode: config.mode, status: 'ACTIVE', id: { not: order.id } }, select: { id: true },
    });
    const refundedUpgrade = !!order.upgradePaymentId && payments.some(p =>
      p.payment_id === order.upgradePaymentId && p.customer.customer_id === order.customerId &&
      p.subscription_id === subscriptionId && p.refund_status === 'full');
    if (refundedUpgrade && renewing && !subscription.cancel_at_next_billing_date) {
      await stopRenewal(config, subscriptionId, subscription.status);
    }
    const otherPaid = refundedUpgrade ? paidUntil(payments.filter(p => p.payment_id !== order.upgradePaymentId), subscriptionId, order.customerId) : null;
    const keepPlus = !!otherPaid && !!order.upgradeBaseUntil && otherPaid > order.upgradeBaseUntil;
    const appliedChange = changePaid && (order.changePlan === 'home' || order.changePlan === 'homePlus') &&
      (order.changePeriod === 'month' || order.changePeriod === 'year');
    await db.proCheckout.update({ where: { id: order.id }, data: {
      ...(appliedChange ? {
        plan: order.changePlan!, period: order.changePeriod!, productId: order.changeProductId,
        ...(order.changePlan === 'homePlus' || order.changePaymentId ? { upgradePaymentId: order.changePaymentId, upgradeBaseUntil: order.paidUntil }
          : { upgradePaymentId: null, upgradeBaseUntil: null }),
        changeProductId: null, changePlan: null, changePeriod: null, changePaymentId: null, changeEffectiveAt: null, changeExpiresAt: null,
      } : {}),
      subscriptionId,
      providerStatus: subscription.status,
      // The subscription may keep the USD base price for an LKR payment. Its amount then says nothing about LKR.
      ...(currency ? { currency } : {}),
      ...(refundedUpgrade && !keepPlus ? { plan: 'home' } : {}),
      recurringAmount: subscription.currency === (currency ?? order.currency) ? subscription.recurring_pre_tax_amount : null,
      // A refunded upgrade has just been told to stop renewing, which `subscription` does not show yet.
      nextBillingAt: renews && !refundedUpgrade && subscription.next_billing_date ? new Date(subscription.next_billing_date) : null,
      cancelAtPeriodEnd: renewing && (refundedUpgrade || subscription.cancel_at_next_billing_date),
      syncedAt: new Date(),
      status: renews && !other && !refundedUpgrade ? 'ACTIVE' : subscription.status === 'pending' ? order.status : 'STOPPED',
      // Without a refund, a shorter list only means that Dodo has not listed a payment yet.
      paidUntil: refundedUpgrade ? otherPaid : refunded ? paid : trialOver ? paid ?? order.paidUntil : later(order.paidUntil, later(paid, trialEnd)),
      trialEndsAt: charged ? null : trialEnd ?? order.trialEndsAt,
    } });
    const after = await coverage(db, order.userId, config.mode);
    const proUntil = nextAccess(user.proUntil, before.any, after.any);
    const homePlusUntil = later(nextAccess(user.homePlusUntil, before.plus, after.plus),
      appliedChange && order.changePlan === 'home' && !order.changePaymentId ? order.changeEffectiveAt : null);
    const now = new Date();
    // A trial is used up once Dodo confirms it. Paying for any plan ends one that is still running.
    const trial = trialEnd ? { trialClaimedAt: user.trialClaimedAt ?? now, ...(proUntil?.getTime() === trialEnd.getTime() ? { trialEndsAt: trialEnd } : {}) }
      : charged && user.trialEndsAt && user.trialEndsAt > now ? { trialEndsAt: now } : {};
    if (proUntil?.getTime() !== user.proUntil?.getTime() || homePlusUntil?.getTime() !== user.homePlusUntil?.getTime() || Object.keys(trial).length) {
      await db.user.update({ where: { id: order.userId }, data: { proUntil, homePlusUntil, ...trial } });
    }
    return other
      ? { outcome: 'duplicate_subscription', duplicate: { orderId: order.id, status: subscription.status } }
      : { outcome: 'synced' };
  }, { maxWait: 10_000, timeout: 25_000 });

  // Checkout refuses a second subscription, but two open payment pages could still both be
  // paid. Keep the first, honour what was paid, and make sure the second never renews.
  const { outcome, duplicate } = result;
  if (duplicate) {
    report('Second subscription for one account; stopping its renewal, consider a refund', duplicate.orderId);
    await stopRenewal(config, subscriptionId, duplicate.status);
  }
  return outcome;
}

async function syncPayment(config: DodoConfig, paymentId: string, checkoutId?: string, authorize?: Authorize): Promise<SyncOutcome> {
  const payment = await getPayment(config, paymentId);
  const named = checkoutId ?? payment.metadata?.[CHECKOUT_ID_KEY];
  if (payment.status === 'failed' && typeof named === 'string') await recordFailedPayment(named).catch(untracked);
  if (!payment.subscription_id) return 'unmatched';
  return syncSubscription(config, payment.subscription_id, {
    paymentId, checkoutId: named, sessionId: payment.checkout_session_id,
  }, authorize);
}

/** Finds out how an unfinished checkout ended. `replace` also closes a page nobody has paid on. */
export async function settlePending(config: DodoConfig, order: ProCheckout, replace: boolean, authorize?: Authorize) {
  const stop = () => prisma.$transaction(async (db) => {
    // Checkout before account, the same order as syncSubscription.
    await db.$queryRaw`SELECT id FROM "ProCheckout" WHERE id = ${order.id} FOR UPDATE`;
    await authorize?.(db, [order.userId]);
    await db.proCheckout.updateMany({ where: { id: order.id, status: 'PENDING', subscriptionId: null }, data: { status: 'STOPPED' } });
  });
  const age = Date.now() - order.createdAt.getTime();
  if (!order.checkoutSessionId) {
    if (age > 60_000) await stop(); // Creating the session failed, so no payment page exists.
    return;
  }
  const session = await getCheckoutSession(config, order.checkoutSessionId).catch((error: unknown) => {
    if (error instanceof DodoError && [404, 410].includes(error.status)) return null;
    throw error;
  });
  if (!session) return void await stop(); // Dodo no longer knows the page, so it cannot be paid.
  if (session.payment_status === 'succeeded' && session.payment_id) return void await syncPayment(config, session.payment_id, order.id, authorize);
  if (session.payment_status === 'failed' || session.payment_status === 'cancelled') {
    if (session.payment_status === 'failed') await recordFailedPayment(order.id).catch(untracked);
    if (replace) await stop();
    return;
  }
  if (!session.payment_id && replace) {
    const closed = await expireCheckoutSession(config, order.checkoutSessionId).then(() => true, () => false);
    if (closed || age > PENDING_WINDOW_MS) await stop();
  }
}

/** Catches up with Dodo for one user, for when a webhook is late or was missed. */
async function refreshUser(config: DodoConfig, userId: string, replacePending = false) {
  const orders = await prisma.proCheckout.findMany({
    where: { userId, mode: config.mode, status: { in: ['PENDING', 'ACTIVE'] } }, orderBy: { createdAt: 'desc' }, take: 3,
  });
  for (const order of orders) {
    if (order.subscriptionId) await syncSubscription(config, order.subscriptionId);
    else await settlePending(config, order, replacePending);
  }
}

function priceList(currency: PlanCurrency) {
  return PAID_PLANS.flatMap((plan) => BILLING_PERIODS.map((period) => ({ plan, period, amount: planPrice(currency, plan, period) })));
}

/** GET /api/billing/prices — public: the prices where the visitor is, on sale or not. */
export async function planPrices(req: Request, res: Response) {
  const currency = currencyFor(buyerCountry(req));
  res.set('Cache-Control', 'no-store').json({ currency, plans: priceList(currency) });
}

async function sendStatus(req: Request, res: Response) {
  const config = dodoConfig();
  const currency = currencyFor(buyerCountry(req));
  if (!config) return res.json({ available: false, currency, plans: [], subscription: null, blocked: null });
  const now = new Date();
  const [user, settings, legacy, orders] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: trialUserFields }),
    experienceSettings(),
    prisma.proCheckout.findFirst({ where: { userId: req.userId, mode: { in: ['live', 'sandbox'] }, status: 'ACTIVE' }, select: { id: true } }),
    prisma.proCheckout.findMany({
      where: { userId: req.userId, mode: config.mode, OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: new Date(now.getTime() - PENDING_WINDOW_MS) } }, { paidUntil: { gt: now } }] },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const current = orders.find((o) => o.status === 'ACTIVE') ?? orders.find((o) => o.paidUntil && o.paidUntil > now);
  const plans = priceList(currency).filter(({ plan, period }) => dodoProductId(plan, period));
  const trialUntil = trialAccessUntil(user, now);
  // A trial never stands in the way of a paid plan. One that renews is changed instead of bought next to it.
  const blocked = current && (current.status === 'ACTIVE' || !trialUntil) ? 'subscribed'
    : legacy ? 'payhere'
    : trialUntil ? null
    : user.manualPlanUntil && user.manualPlanUntil > now ? 'complimentary'
    : user.proUntil && user.proUntil > now ? 'covered' : null;
  res.set('Cache-Control', 'no-store').json({
    available: plans.length > 0,
    test: config.test,
    currency,
    plans,
    subscription: current ? {
      plan: current.plan, period: current.period, currency: current.currency,
      amount: planPrice(current.currency as PlanCurrency, current.plan as PaidPlan, current.period as BillingPeriod),
      renews: current.status === 'ACTIVE', paidUntil: current.paidUntil,
      change: current.changePlan === 'home' ? { plan: current.changePlan, effectiveAt: current.changeEffectiveAt } : null,
      trialEndsAt: current.trialEndsAt && current.trialEndsAt > now ? current.trialEndsAt : null,
      changing: !!current.changeProductId && !!current.changePaymentId,
      paymentFailed: current.status === 'ACTIVE' && ['past_due', 'on_hold'].includes(current.providerStatus ?? ''),
    } : null,
    pending: orders.some((o) => o.status === 'PENDING'),
    blocked,
    trialUntil,
    trialOffer: settings.trialEnabled && trialOnSale() && await canStartTrial(prisma, req.userId!, user, now) ? { days: settings.trialDays } : null,
    accessUntil: user.proUntil && user.proUntil > now ? user.proUntil : null,
  });
}

/** GET /api/billing/dodo */
export const dodoStatus = sendStatus;

/** POST /api/billing/dodo/sync — used after returning from checkout, before the webhook lands. */
export async function syncDodo(req: Request, res: Response) {
  const config = dodoConfig();
  if (config) {
    await refreshUser(config, req.userId!).catch((error: unknown) => console.warn('[dodo] Refresh failed:', (error as Error).name));
  }
  return sendStatus(req, res);
}

const choiceSchema = z.object({ plan: z.enum(['home', 'homePlus']), period: z.enum(['month', 'year']) }).strict();
const checkoutSchema = choiceSchema.extend({
  platform: z.enum(['web', 'native']),
  phone: phoneSchema,
  /** Start with the free trial: a card is taken, nothing is charged until the trial ends. */
  trial: z.literal(true).optional(),
}).strict().refine((input) => !input.trial || (input.plan === TRIAL_PLAN && input.period === TRIAL_PERIOD));

/** POST /api/billing/dodo/interest — a price was tapped and the contact step opened. */
export async function choosePlan(req: Request, res: Response) {
  const parsed = choiceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Choose a plan and billing period' });
  const config = dodoConfig();
  if (config) await recordIntent({ userId: req.userId!, mode: config.mode, ...parsed.data, currency: currencyFor(buyerCountry(req)) });
  return res.sendStatus(204);
}

/** Reserves the checkout while holding the account lock, so two taps cannot start two. */
async function reserve(config: DodoConfig, userId: string, plan: PaidPlan, period: BillingPeriod, productId: string, currency: PlanCurrency, trial: boolean) {
  return prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const now = new Date();
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: trialUserFields });
    const onTrial = !!trialAccessUntil(user, now);
    const existing = await db.proCheckout.findFirst({
      where: {
        userId, ...(config.test ? {} : { mode: { in: ['live', 'dodo_live'] } }),
        OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: new Date(now.getTime() - PENDING_WINDOW_MS) } }, { paidUntil: { gt: now } }],
      },
      orderBy: { status: 'asc' }, // ACTIVE first
      select: { status: true, trialEndsAt: true },
    });
    if (existing?.status === 'PENDING') return { error: 'A payment is still being processed. Try again in a few minutes.' } as const;
    if (existing?.status === 'ACTIVE') return { error: 'You already have a subscription.' } as const;
    // What is left of a trial that will not renew does not hold up a paid plan.
    if (user.suspendedAt || (existing && !(onTrial && existing.trialEndsAt)) ||
        (!onTrial && [user.proUntil, user.manualPlanUntil].some((until) => until && until > now))) {
      return { error: 'Your current access is still valid. You can subscribe when it ends.' } as const;
    }
    let trialDays: number | null = null;
    if (trial) {
      await lockTrialSettings(db);
      const settings = await experienceSettings(db);
      if (!settings.trialEnabled || !await canStartTrial(db, userId, user, now)) {
        return { error: 'The free trial is not available for this account.' } as const;
      }
      trialDays = settings.trialDays;
    }
    const known = await db.proCheckout.findFirst({
      where: { userId, mode: config.mode, customerId: { not: null } }, orderBy: { createdAt: 'desc' }, select: { customerId: true },
    });
    return db.proCheckout.create({ data: { userId, mode: config.mode, plan, period, currency, productId, trialDays, customerId: known?.customerId } });
  });
}

/** POST /api/billing/dodo/checkout */
export async function startDodoCheckout(req: Request, res: Response) {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    const phone = parsed.error.issues.some((issue) => issue.path[0] === 'phone');
    return res.status(400).json({ message: phone ? 'Enter a valid phone number' : 'Choose a plan and billing period' });
  }
  const { plan, period, platform, phone, trial } = parsed.data;
  const config = dodoConfig();
  const productId = dodoProductId(plan, period);
  if (!config || !productId) return res.status(503).json(unavailable);
  // Kept on the profile, where the customer can see, change or remove it.
  await prisma.user.update({ where: { id: req.userId }, data: { phone } });

  try {
    if (!await productMatches(config, productId, plan, period)) {
      console.error(`[dodo] Product for ${plan}/${period} must cost USD ${planPrice('USD', plan, period)} per ${period}, with a by-country price of LKR ${planPrice('LKR', plan, period)} for Sri Lanka and no trial or discount`);
      return res.status(503).json(unavailable);
    }
    await refreshUser(config, req.userId!, true);
  } catch (error) {
    console.error('[dodo] Checkout check failed:', (error as Error).message.slice(0, 200));
    return res.status(503).json(unavailable);
  }

  const country = buyerCountry(req);
  const currency = currencyFor(country);
  const order = await reserve(config, req.userId!, plan, period, productId, currency, !!trial);
  if ('error' in order) return res.status(409).json({ message: order.error });

  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { email: true, name: true } });
    const customerId = order.customerId ?? await createCustomer(config, user.email, user.name);
    const planUrl = platform === 'native' ? NATIVE_PLAN_URL : new URL('/profile/plan', webOrigin()).href;
    // Saved before the session exists, so that even an instant webhook can be matched.
    await prisma.proCheckout.update({ where: { id: order.id }, data: { customerId } });
    const session = await createCheckoutSession(config, {
      checkoutId: order.id, productId, customerId, country, currency, trialDays: order.trialDays,
      returnUrl: `${planUrl}?payment=returned`, cancelUrl: `${planUrl}?payment=cancelled`,
    });
    await prisma.proCheckout.update({ where: { id: order.id }, data: { checkoutSessionId: session.sessionId } });
    await recordIntent({ userId: req.userId!, mode: config.mode, plan, period, currency, checkoutId: order.id }).catch(untracked);
    return res.set('Cache-Control', 'no-store').status(201).json({ checkoutUrl: session.url });
  } catch (error) {
    // The payment page was never handed out, so nobody can pay on it.
    await prisma.proCheckout.updateMany({ where: { id: order.id, status: 'PENDING' }, data: { status: 'STOPPED' } });
    console.error('[dodo] Checkout could not be created:', (error as Error).message.slice(0, 200));
    return res.status(503).json(unavailable);
  }
}

/**
 * Change only a renewing Dodo subscription. A paid one keeps its billing interval. During a free
 * trial any other plan or interval can be paid for, which ends the trial.
 */
export async function changeDodoPlan(req: Request, res: Response) {
  const parsed = z.object({ plan: z.enum(['home', 'homePlus']), period: z.enum(['month', 'year']).optional(), platform: z.enum(['web', 'native']) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Choose a valid plan' });
  const config = dodoConfig();
  if (!config) return res.status(503).json(unavailable);
  const { plan, platform } = parsed.data;
  const order = await prisma.proCheckout.findFirst({
    where: { userId: req.userId, mode: config.mode, status: 'ACTIVE', subscriptionId: { not: null } },
    orderBy: { createdAt: 'desc' },
  });
  if (!order?.subscriptionId || !order.customerId || !order.paidUntil || order.paidUntil <= new Date())
    return res.status(409).json({ message: 'No eligible renewing subscription was found' });
  if (order.period !== 'month' && order.period !== 'year') return res.status(409).json(unavailable);
  const endsTrial = !!order.trialEndsAt;
  const period = parsed.data.period ?? order.period;
  if ((order.plan === plan && order.period === period) || (!endsTrial && (order.plan === plan || order.period !== period)))
    return res.status(409).json({ message: 'No eligible renewing subscription was found' });
  const productId = dodoProductId(plan, period);
  if (!productId) return res.status(503).json(unavailable);
  const upgrade = endsTrial || plan === 'homePlus';
  try {
    const sub = await getSubscription(config, order.subscriptionId);
    if (sub.customer.customer_id !== order.customerId || sub.product_id !== order.productId ||
        sub.status !== 'active' || sub.cancel_at_next_billing_date)
      return res.status(409).json({ message: 'This subscription is not renewing. Resume it before changing plans.' });
    if (!await productMatches(config, productId, plan, period)) return res.status(503).json(unavailable);
    // Serialize requests and record the target before calling the provider. A retry
    // replaces an unpaid link at Dodo; an in-progress or paid link is rejected there.
    const claim = await prisma.proCheckout.updateMany({
      where: { id: order.id, status: 'ACTIVE', productId: order.productId,
        // The choice may also move to another plan while the first link is unpaid.
        OR: [{ changeProductId: null }, ...(upgrade ? [{ AND: { OR: [{ changeProductId: productId }, { changePaymentId: { not: null } }] },
          OR: [{ changeExpiresAt: { not: null } }, { changeEffectiveAt: { lt: new Date(Date.now() - 60_000) } }] }] : [])] },
      data: { changeProductId: productId, changePlan: plan, changePeriod: period,
        changeExpiresAt: null, changeEffectiveAt: upgrade ? new Date() : order.paidUntil },
    });
    if (!claim.count) return res.status(409).json({ message: 'Another plan change is pending' });
    const url = platform === 'native' ? NATIVE_PLAN_URL : new URL('/profile/plan', webOrigin()).href;
    const result = await changeSubscriptionPlan(config, order.subscriptionId, productId, endsTrial ? 'endTrial' : upgrade ? 'upgrade' : 'downgrade', `${url}?payment=upgrade`);
    if (upgrade) {
      if (!result.payment_id || !result.payment_link || !isDodoCheckoutUrl(result.payment_link))
        throw new Error('Dodo did not return a valid payment link');
      await prisma.proCheckout.update({ where: { id: order.id }, data: { changePaymentId: result.payment_id, changeExpiresAt: result.expires_on ? new Date(result.expires_on) : null } });
      return res.set('Cache-Control', 'no-store').json({ checkoutUrl: result.payment_link });
    }
    return sendStatus(req, res);
  } catch (error) {
    // The earlier link may have just been paid, so its target must stay on record.
    if (order.changePaymentId && order.changeProductId && order.changeProductId !== productId) {
      await prisma.proCheckout.updateMany({ where: { id: order.id, changeProductId: productId, changePaymentId: order.changePaymentId }, data: {
        changeProductId: order.changeProductId, changePlan: order.changePlan, changePeriod: order.changePeriod,
        changeExpiresAt: order.changeExpiresAt, changeEffectiveAt: order.changeEffectiveAt,
      } });
    }
    console.error('[dodo] Plan change failed:', (error as Error).message.slice(0, 200));
    return res.status(503).json({ message: 'Plan change could not be confirmed. Please try again.' });
  }
}

/** Explicitly resume a scheduled cancellation before changing its plan. */
export async function resumeDodoSubscription(req: Request, res: Response) {
  const config = dodoConfig();
  if (!config) return res.status(503).json(unavailable);
  const order = await prisma.proCheckout.findFirst({
    where: { userId: req.userId, mode: config.mode, status: 'STOPPED',
      paidUntil: { gt: new Date() }, subscriptionId: { not: null } },
    orderBy: { createdAt: 'desc' },
  });
  if (!order?.subscriptionId || !order.customerId ||
      !PAID_PLANS.includes(order.plan as PaidPlan) || !BILLING_PERIODS.includes(order.period as BillingPeriod) ||
      dodoProductId(order.plan as PaidPlan, order.period as BillingPeriod) !== order.productId)
    return res.status(409).json({ message: 'This subscription cannot be resumed' });
  try {
    if (order.upgradePaymentId && (await getPayment(config, order.upgradePaymentId)).refund_status === 'full')
      return res.status(409).json({ message: 'This subscription cannot be resumed' });
    const sub = await getSubscription(config, order.subscriptionId);
    if (sub.customer.customer_id !== order.customerId || sub.product_id !== order.productId ||
        sub.status !== 'active' || !sub.cancel_at_next_billing_date)
      return res.status(409).json({ message: 'This subscription cannot be resumed' });
    await resumeRenewal(config, order.subscriptionId);
    await syncSubscription(config, order.subscriptionId);
    return sendStatus(req, res);
  } catch {
    return res.status(503).json({ message: 'Resume could not be confirmed. Please try again.' });
  }
}

/** DELETE /api/billing/dodo — stops renewal; paid access stays until its end date. */
export async function cancelDodoSubscription(req: Request, res: Response) {
  const config = dodoConfig();
  if (!config) return res.status(503).json({ message: 'Billing management is unavailable right now' });
  const order = await prisma.proCheckout.findFirst({
    where: { userId: req.userId, mode: config.mode, status: 'ACTIVE', subscriptionId: { not: null } }, orderBy: { createdAt: 'desc' },
  });
  if (!order?.subscriptionId) return res.status(404).json({ message: 'No renewing subscription was found' });
  const linked = order.changePlan === 'homePlus' || !!order.changePaymentId;
  if (order.changeProductId && linked && (!order.changeExpiresAt || order.changeExpiresAt > new Date())) {
    return res.status(409).json({ message: 'Finish or retry the pending upgrade before cancelling. Its payment link must expire first.' });
  }
  try {
    if (order.changePlan === 'home' && !linked) {
      await cancelScheduledPlan(config, order.subscriptionId);
      await prisma.proCheckout.update({ where: { id: order.id }, data: {
        changeProductId: null, changePlan: null, changePeriod: null, changeEffectiveAt: null, changePaymentId: null,
      } });
    }
    const subscription = await getSubscription(config, order.subscriptionId);
    if (RENEWING.includes(subscription.status) && !subscription.cancel_at_next_billing_date) {
      await stopRenewal(config, order.subscriptionId, subscription.status);
    }
    await syncSubscription(config, order.subscriptionId);
    const updated = await prisma.proCheckout.findUnique({ where: { id: order.id }, select: { status: true } });
    if (updated?.status === 'ACTIVE') throw new Error('Cancellation is not confirmed yet');
  } catch (error) {
    console.error('[dodo] Cancellation failed:', (error as Error).message.slice(0, 200));
    return res.status(503).json({ message: 'The cancellation could not be confirmed. Please try again.' });
  }
  return sendStatus(req, res);
}

const eventSchema = z.object({
  type: z.string().max(100),
  data: z.object({
    subscription_id: z.string().nullish(),
    payment_id: z.string().nullish(),
    checkout_session_id: z.string().nullish(),
    metadata: z.record(z.unknown()).nullish(),
  }),
});

/** Also used by the admin panel to run a failed event again; everything is read back from Dodo. */
export async function processDodoEvent(config: DodoConfig, event: BillingEventRef, authorize?: Authorize): Promise<SyncOutcome> {
  const { type, subscriptionId, paymentId, checkoutId } = event;
  if (type.startsWith('subscription.') && subscriptionId) return syncSubscription(config, subscriptionId, { paymentId, checkoutId }, authorize);
  if ((type.startsWith('payment.') || type === 'refund.succeeded' || type.startsWith('dispute.')) && paymentId) return syncPayment(config, paymentId, undefined, authorize);
  return 'unmatched';
}

/** POST /api/billing/dodo/webhook — req.body is the raw request body (see app.ts). */
export async function dodoWebhook(req: Request, res: Response) {
  const config = dodoConfig();
  if (!config) return res.sendStatus(503);
  const id = req.get('webhook-id');
  if (!Buffer.isBuffer(req.body) || !id || id.length > 200 || !validWebhook(config.webhookKey, {
    id, timestamp: req.get('webhook-timestamp'), signature: req.get('webhook-signature'),
  }, req.body)) return res.sendStatus(401);

  let json: unknown;
  try { json = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  const event = eventSchema.safeParse(json);
  if (!event.success) return res.sendStatus(200); // An event type without the fields used here.
  const { type, data } = event.data;

  const checkoutId = data.metadata?.[CHECKOUT_ID_KEY];
  const ref: BillingEventRef = {
    mode: config.mode, id, type, subscriptionId: data.subscription_id, paymentId: data.payment_id,
    checkoutId: typeof checkoutId === 'string' ? checkoutId : null,
  };

  try {
    if (await alreadyHandled(ref)) return res.sendStatus(200);
    await beginEvent(ref);
    await finishEvent(ref, await processDodoEvent(config, ref));
    return res.sendStatus(200);
  } catch (error) {
    // Dodo delivers the event again after a 503. An admin can also retry it.
    console.error(`[dodo] ${type} failed:`, (error as Error).message.slice(0, 200));
    await failEvent(ref, error);
    return res.sendStatus(503);
  }
}
