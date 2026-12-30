import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { isStagingDeployment } from '../utils/webOrigin';
import { LOCAL_COUNTRY, minorUnits, planPrice, type BillingPeriod, type PaidPlan, type PlanCurrency } from './plans';

/**
 * Dodo Payments REST client and webhook verification.
 * API reference: https://docs.dodopayments.com/api-reference/introduction
 */
const HOSTS = {
  test_mode: 'https://test.dodopayments.com',
  live_mode: 'https://live.dodopayments.com',
} as const;

/** Dodo accepts 15 to 1440. Shorter than PENDING_WINDOW_MS so a stale page cannot be paid later. */
export const SESSION_MINUTES = 30;
export const PENDING_WINDOW_MS = 45 * 60_000;
export const CHECKOUT_ID_KEY = 'riyalog_checkout_id';

/**
 * Test cards are free, so a test payment must never unlock an account in the production
 * database. Test mode therefore only works on the staging API and on a local machine.
 */
function testModeAllowed() {
  if (isStagingDeployment()) return true;
  return !process.env.VERCEL && !process.env.VERCEL_ENV && process.env.NODE_ENV !== 'production';
}

export function dodoConfig() {
  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT;
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim();
  if ((environment !== 'test_mode' && environment !== 'live_mode') || !apiKey || !webhookKey) return null;
  if (environment === 'test_mode' && !testModeAllowed()) return null;
  const test = environment === 'test_mode';
  return { test, mode: test ? 'dodo_test' : 'dodo_live', apiKey, webhookKey, host: HOSTS[environment] } as const;
}
export type DodoConfig = NonNullable<ReturnType<typeof dodoConfig>>;

/** Product per plan and period. A plan without a product is simply not on sale. */
export function dodoProductId(plan: PaidPlan, period: BillingPeriod) {
  const env = process.env;
  const ids = {
    home: { month: env.DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY, year: env.DODO_PAYMENTS_PRODUCT_ID_HOME_YEARLY },
    homePlus: { month: env.DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_MONTHLY, year: env.DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_YEARLY },
  };
  return ids[plan][period]?.trim() || null;
}

export class DodoError extends Error {
  constructor(readonly status: number, action: string) {
    super(`Dodo Payments ${action} failed with status ${status}`);
  }
}

async function request(config: DodoConfig, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: object): Promise<unknown> {
  const response = await fetch(config.host + path, {
    method,
    headers: { Authorization: `Bearer ${config.apiKey}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(8000),
  });
  // The response body can repeat customer details, so only the status is reported.
  if (!response.ok) throw new DodoError(response.status, `${method} ${path.split(/[/?]/)[1]}`);
  return response.json().catch(() => null);
}

const segment = encodeURIComponent;
const metadata = z.record(z.unknown()).nullish();
const customer = z.object({ customer_id: z.string().min(1) });

const subscriptionSchema = z.object({
  subscription_id: z.string().min(1),
  product_id: z.string(),
  quantity: z.number(),
  currency: z.string(),
  status: z.string(),
  cancel_at_next_billing_date: z.boolean(),
  next_billing_date: z.string().datetime({ offset: true }).nullish(),
  recurring_pre_tax_amount: z.number().int().nullish(),
  trial_period_days: z.number().int().nullish(),
  has_payment_method: z.boolean().nullish(),
  customer,
  metadata,
});
const paymentSchema = z.object({
  payment_id: z.string().min(1),
  status: z.string().nullish(),
  subscription_id: z.string().nullish(),
  checkout_session_id: z.string().nullish(),
  total_amount: z.number(),
  refund_status: z.string().nullish(),
  customer,
  metadata,
  service_periods: z.array(z.object({ subscription_id: z.string(), ends_at: z.string().datetime({ offset: true }) })),
  // Only for the payment ledger (ledger.ts); access never depends on these. The list
  // response leaves out fees, refunds and failure codes.
  currency: z.string().nullish(),
  created_at: z.string().datetime({ offset: true }).nullish(),
  tax: z.number().int().nullish(),
  settlement_currency: z.string().nullish(),
  settlement_amount: z.number().int().nullish(),
  settlement_fee: z.number().int().nullish(),
  error_code: z.string().nullish(),
  refunds: z.array(z.object({ status: z.string(), amount: z.number().int().nullish(), created_at: z.string() })).nullish(),
  dispute_status: z.string().nullish(),
  disputes: z.array(z.object({ dispute_status: z.string() })).nullish(),
});
export type DodoPayment = z.infer<typeof paymentSchema>;
export type DodoSubscription = z.infer<typeof subscriptionSchema>;

export async function getSubscription(config: DodoConfig, id: string) {
  return subscriptionSchema.parse(await request(config, 'GET', `/subscriptions/${segment(id)}`));
}

export async function getPayment(config: DodoConfig, id: string) {
  return paymentSchema.parse(await request(config, 'GET', `/payments/${segment(id)}`));
}

export async function listPayments(config: DodoConfig, subscriptionId: string) {
  const pageSize = 100;
  const all: DodoPayment[] = [];
  for (let page = 0; page < 20; page++) {
    const result = z.object({ items: z.array(paymentSchema) }).parse(await request(config, 'GET',
      `/payments?subscription_id=${segment(subscriptionId)}&page_size=${pageSize}&page_number=${page}`));
    all.push(...result.items);
    if (result.items.length < pageSize) break;
  }
  return all;
}

export async function createCustomer(config: DodoConfig, email: string, name: string) {
  return customer.parse(await request(config, 'POST', '/customers', { email, name })).customer_id;
}

const payoutSchema = z.object({
  payout_id: z.string(), status: z.string(), currency: z.string(), amount: z.number(), fee: z.number(), created_at: z.string(),
});

/** Latest transfers from the Dodo balance to the owner's bank account. */
export async function listPayouts(config: DodoConfig) {
  return z.object({ items: z.array(payoutSchema) }).parse(await request(config, 'GET', '/payouts?page_size=20')).items;
}

/** Only ever send people to Dodo's own hosted checkout. */
export function isDodoCheckoutUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.endsWith('.dodopayments.com');
  } catch {
    return false;
  }
}

export async function createCheckoutSession(config: DodoConfig, input: {
  checkoutId: string; productId: string; customerId: string; country: string | null; currency: PlanCurrency; returnUrl: string; cancelUrl: string;
  /** Free days before the first charge. Dodo still asks for a card. */
  trialDays?: number | null;
}) {
  const session = z.object({ session_id: z.string().min(1), checkout_url: z.string().refine(isDodoCheckoutUrl) })
    .parse(await request(config, 'POST', '/checkouts', {
      product_cart: [{ product_id: input.productId, quantity: 1 }],
      customer: { customer_id: input.customerId },
      // Dodo picks the price from the billing country: the LKR rule for Sri Lanka, else USD.
      billing_currency: input.currency,
      ...(input.country ? { billing_address: { country: input.country } } : {}),
      feature_flags: {
        // Changing the country would change the price that the app just showed.
        ...(input.country ? { allow_customer_editing_country: false } : {}),
        allow_currency_selection: false, allow_discount_code: false, allow_customer_editing_email: false,
      },
      ...(input.trialDays ? { subscription_data: { trial_period_days: input.trialDays } } : {}),
      metadata: { [CHECKOUT_ID_KEY]: input.checkoutId },
      return_url: input.returnUrl,
      cancel_url: input.cancelUrl,
      session_expires_in_minutes: SESSION_MINUTES,
    }));
  return { sessionId: session.session_id, url: session.checkout_url };
}

/**
 * `upgrade` keeps the billing date and collects the prorated difference. `endTrial` ends a free
 * trial: the full price is due now and the billing period starts now. `downgrade` waits for the
 * next billing date.
 */
export async function changeSubscriptionPlan(config: DodoConfig, id: string, productId: string, kind: 'upgrade' | 'endTrial' | 'downgrade', returnUrl: string) {
  const now = kind !== 'downgrade';
  return z.object({ payment_id: z.string().nullish(), payment_link: z.string().nullish(), expires_on: z.string().datetime({ offset: true }).nullish() })
    .parse(await request(config, 'POST', `/subscriptions/${segment(id)}/change-plan`, {
      product_id: productId, quantity: 1,
      proration_billing_mode: kind === 'upgrade' ? 'prorated_immediately_keep_cycle' : 'full_immediately',
      effective_at: now ? 'immediately' : 'next_billing_date',
      on_payment_failure: 'prevent_change',
      ...(now ? { collect_via_payment_link: true, cancel_older_payment_link: true, return_url: returnUrl } : {}),
    }));
}

export async function getCheckoutSession(config: DodoConfig, id: string) {
  return z.object({ payment_id: z.string().nullish(), payment_status: z.string().nullish() })
    .parse(await request(config, 'GET', `/checkouts/${segment(id)}`));
}

/** Rejected by Dodo (409) once the customer has started paying. */
export async function expireCheckoutSession(config: DodoConfig, id: string) {
  await request(config, 'POST', `/checkouts/${segment(id)}/expire`);
}

export async function cancelScheduledPlan(config: DodoConfig, id: string) {
  await request(config, 'DELETE', `/subscriptions/${segment(id)}/change-plan/scheduled`);
}

export async function resumeRenewal(config: DodoConfig, id: string) {
  await request(config, 'PATCH', `/subscriptions/${segment(id)}`, { cancel_at_next_billing_date: false });
}

/**
 * Stops future charges. A healthy subscription runs to the end of its paid period. One
 * with an unpaid renewal has no period left to keep, so it ends now, which also stops
 * Dodo from retrying the card.
 */
export async function stopRenewal(config: DodoConfig, id: string, status: string) {
  await request(config, 'PATCH', `/subscriptions/${segment(id)}`,
    status === 'active' ? { cancel_at_next_billing_date: true } : { status: 'cancelled' });
}

/**
 * Refuse to sell when the dashboard differs from the prices the app shows: a USD base price,
 * plus a "by country" price in LKR for Sri Lanka.
 */
export async function productMatches(config: DodoConfig, productId: string, plan: PaidPlan, period: BillingPeriod) {
  const path = `/products/${segment(productId)}`;
  const [product, localized] = await Promise.all([request(config, 'GET', path), request(config, 'GET', `${path}/localized-prices`)]);
  const { price, pricing_mode: mode } = z.object({
    pricing_mode: z.string().nullish(),
    price: z.object({
      type: z.string(),
      currency: z.string().optional(),
      price: z.number().optional(),
      payment_frequency_count: z.number().optional(),
      payment_frequency_interval: z.string().optional(),
      trial_period_days: z.number().nullish(),
      trial_amount: z.number().nullish(),
      trial_payment_method_optional: z.boolean().nullish(),
      discount: z.number().nullish(),
      discount_bps: z.number().nullish(),
      purchasing_power_parity: z.boolean().nullish(),
    }),
  }).parse(product);
  const { items } = z.object({ items: z.array(z.object({ amount: z.number(), currency: z.string(), country_code: z.string().nullish() })) }).parse(localized);
  return price.type === 'recurring_price' && price.currency === 'USD' &&
    price.price === minorUnits(planPrice('USD', plan, period)) && price.payment_frequency_count === 1 &&
    price.payment_frequency_interval?.toLowerCase() === period &&
    // The free trial is asked for per checkout. It must cost nothing and must not start without a card.
    !price.trial_period_days && !price.trial_amount && !price.trial_payment_method_optional && !price.discount && !price.discount_bps && !price.purchasing_power_parity &&
    mode === 'by_country' && items.some((item) => item.country_code === LOCAL_COUNTRY && item.currency === 'LKR' &&
      item.amount === minorUnits(planPrice('LKR', plan, period)));
}

/** End of the paid access these payments prove, for one subscription of one customer. */
export function paidUntil(payments: DodoPayment[], subscriptionId: string, customerId: string) {
  const ends = payments
    .filter((p) => p.status === 'succeeded' && p.total_amount > 0 && p.refund_status !== 'full' && p.customer.customer_id === customerId)
    .flatMap((p) => p.service_periods)
    .filter((period) => period.subscription_id === subscriptionId)
    .map((period) => Date.parse(period.ends_at));
  return ends.length ? new Date(Math.max(...ends)) : null;
}

/** Whether the customer has paid anything, even if it was refunded later. */
export const wasCharged = (payments: DodoPayment[], subscriptionId: string, customerId: string) => payments.some((p) =>
  p.status === 'succeeded' && p.total_amount > 0 && p.subscription_id === subscriptionId && p.customer.customer_id === customerId);

/**
 * End of the free trial that Dodo confirms for a checkout that asked for one: the subscription runs,
 * a card is on file and nothing was charged yet. Never longer than the days asked for, plus a day
 * for the time spent on the payment page, so a later billing date cannot pass for a longer trial.
 */
export function freeTrialUntil(order: { trialDays: number | null; createdAt: Date }, subscription: DodoSubscription, charged: boolean) {
  if (!order.trialDays || charged || subscription.status !== 'active' || !subscription.has_payment_method ||
      subscription.trial_period_days !== order.trialDays || !subscription.next_billing_date) return null;
  return new Date(Math.min(Date.parse(subscription.next_billing_date), order.createdAt.getTime() + (order.trialDays + 1) * 86_400_000));
}

/** The payment currency is the amount charged to the buyer. Subscription currency can be the base price currency. */
export function paidCurrency(payments: DodoPayment[], subscriptionId: string, customerId: string): PlanCurrency | null {
  const periods = payments
    .filter((p) => p.status === 'succeeded' && p.total_amount > 0 && p.refund_status !== 'full' &&
      p.customer.customer_id === customerId && (p.currency === 'LKR' || p.currency === 'USD'))
    .flatMap((p) => p.service_periods.filter((period) => period.subscription_id === subscriptionId)
      .map((period) => ({ end: Date.parse(period.ends_at), currency: p.currency as PlanCurrency })))
    .sort((a, b) => b.end - a.end);
  return periods[0]?.currency ?? null;
}

const TOLERANCE_SECONDS = 5 * 60;

/** Standard Webhooks (https://www.standardwebhooks.com): HMAC-SHA256 of "id.timestamp.body". */
export function validWebhook(secret: string, headers: { id?: string; timestamp?: string; signature?: string }, body: Buffer, now = Date.now()) {
  const { id, timestamp, signature } = headers;
  if (!id || !signature || !timestamp || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  if (!key.length) return false;
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest();
  // Several signatures are sent while a secret is being rotated.
  return signature.split(' ').some((entry) => {
    const [version, value] = entry.split(',');
    if (version !== 'v1' || !value) return false;
    const given = Buffer.from(value, 'base64');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
