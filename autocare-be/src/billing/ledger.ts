import type { Prisma, ProCheckout } from '@prisma/client';
import { z } from 'zod';
import { getPayment, type DodoConfig, type DodoPayment } from './dodo';

/**
 * The payment ledger. Rows are written only from what a provider's API returned, and are
 * updated in place when the same payment is read again (refund, dispute, fee). A field the
 * response leaves out keeps the value from an earlier, more detailed response.
 */
type Order = Pick<ProCheckout, 'id' | 'userId' | 'mode' | 'plan' | 'period' | 'changePaymentId' | 'changePlan' | 'changePeriod' | 'upgradePaymentId'>;
type Row = Omit<Prisma.BillingPaymentUncheckedCreateInput, 'id' | 'mode' | 'checkoutId' | 'userId' | 'plan' | 'period' | 'syncedAt'>;

async function save(db: Prisma.TransactionClient, order: Order, row: Row) {
  const { providerPaymentId } = row;
  // A paid plan change belongs to the target plan, even though the checkout still
  // carries its original plan until the same sync transaction confirms the change.
  const changing = providerPaymentId === order.changePaymentId && !!order.changePlan && !!order.changePeriod;
  // A fully refunded upgrade may have already reverted the checkout to Home.
  // Keep the purchased plan on its historical (refunded) payment row.
  const changedPayment = changing || (providerPaymentId === order.upgradePaymentId && row.refundStatus !== 'full');
  const plan = changing ? order.changePlan! : order.plan;
  const period = changing ? order.changePeriod! : order.period;
  await db.billingPayment.upsert({
    where: { mode_providerPaymentId: { mode: order.mode, providerPaymentId } },
    create: { ...row, mode: order.mode, checkoutId: order.id, userId: order.userId, plan, period },
    // Reconcile rows that were previously saved against the original trial plan.
    update: { ...row, ...(changedPayment ? { plan, period } : {}), syncedAt: new Date() },
  });
}

function dodoStatus(status: string | null | undefined) {
  if (status === 'succeeded' || status === 'failed' || status === 'cancelled') return status;
  return status?.startsWith('requires_') ? 'requires_action' : 'processing';
}

export function dodoRow(payment: DodoPayment): Row | null {
  if (!payment.currency || !payment.created_at) return null;
  const refunds = payment.refunds?.filter((refund) => refund.status === 'succeeded') ?? [];
  const full = payment.refund_status === 'full';
  const amounts = refunds.map((refund) => refund.amount);
  // A partial refund without a stated amount stays unknown. It is not guessed.
  const refunded = full ? payment.total_amount
    : amounts.length && amounts.every((amount) => typeof amount === 'number') ? amounts.reduce<number>((sum, amount) => sum + amount!, 0)
    : undefined;
  const refundedAt = refunds.map((refund) => refund.created_at).sort().at(-1);
  return {
    providerPaymentId: payment.payment_id,
    subscriptionId: payment.subscription_id ?? undefined,
    status: dodoStatus(payment.status),
    currency: payment.currency,
    amount: payment.total_amount,
    tax: payment.tax ?? undefined,
    refundStatus: payment.refund_status ?? 'none',
    refundedAmount: refunded,
    refundedAt: refundedAt ? new Date(refundedAt) : undefined,
    disputeStatus: payment.dispute_status ?? payment.disputes?.at(-1)?.dispute_status ?? undefined,
    failureCode: payment.error_code?.slice(0, 60) ?? undefined,
    settlementCurrency: payment.settlement_currency ?? undefined,
    settlementAmount: payment.settlement_amount ?? undefined,
    feeAmount: payment.settlement_fee ?? undefined,
    paidAt: new Date(payment.created_at),
  };
}

/** Fees, refund amounts and failure codes are only in the single-payment response. */
const DETAILS_PER_SYNC = 5;

export async function recordDodoPayments(db: Prisma.TransactionClient, config: DodoConfig, order: Order, payments: DodoPayment[], detailed?: string) {
  const known = new Map((await db.billingPayment.findMany({
    where: { mode: order.mode, providerPaymentId: { in: payments.map((p) => p.payment_id) } },
    select: { providerPaymentId: true, status: true, feeAmount: true, refundStatus: true, refundedAmount: true, disputeStatus: true },
  })).map((row) => [row.providerPaymentId, row]));
  const incomplete = payments.filter((payment) => {
    if (payment.payment_id === detailed) return false;
    const row = known.get(payment.payment_id);
    return !row || row.status !== dodoStatus(payment.status) || (row.status === 'succeeded' && row.feeAmount === null) ||
      row.refundStatus !== (payment.refund_status ?? 'none') || (row.refundStatus !== 'none' && row.refundedAmount === null) ||
      (payment.dispute_status ?? null) !== row.disputeStatus;
  }).slice(0, DETAILS_PER_SYNC);
  // Best effort: a missing fee must never hold up someone's access.
  const details = new Map((await Promise.all(incomplete.map((p) => getPayment(config, p.payment_id).catch(() => null))))
    .flatMap((payment) => (payment ? [[payment.payment_id, payment] as const] : [])));
  for (const payment of payments) {
    const row = dodoRow({ ...payment, ...details.get(payment.payment_id) });
    if (row) await save(db, order, row);
    else console.warn('[dodo] A payment without currency or date was left out of the ledger');
  }
}

const payHerePayment = z.object({
  payment_id: z.coerce.string().min(1).max(40),
  order_id: z.string(),
  status: z.string(),
  currency: z.string().length(3),
  amount: z.coerce.number().nonnegative(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
  amount_detail: z.object({ currency: z.string().length(3), fee: z.coerce.number(), net: z.coerce.number() }).nullish().catch(null),
});
const cents = (amount: number) => Math.round(amount * 100);

/** `raw` is PayHere's payment list for one subscription. PayHere lists no failed attempts. */
export async function recordPayHerePayments(db: Prisma.TransactionClient, order: Order, subscriptionId: string, raw: unknown) {
  if (!Array.isArray(raw)) return;
  for (const item of raw) {
    const { success, data: payment } = payHerePayment.safeParse(item);
    if (!success || payment.order_id !== order.id) {
      console.warn('[payhere] A payment with an unexpected format was left out of the ledger');
      continue;
    }
    const detail = payment.amount_detail;
    await save(db, order, {
      providerPaymentId: payment.payment_id,
      subscriptionId,
      status: /^(RECEIVED|REFUND|CHARGEBACK)/.test(payment.status) ? 'succeeded' : 'processing',
      currency: payment.currency,
      amount: cents(payment.amount),
      // PayHere does not say how much was refunded.
      refundStatus: payment.status === 'REFUNDED' ? 'unknown' : 'none',
      disputeStatus: payment.status === 'CHARGEBACKED' ? 'chargeback' : undefined,
      settlementCurrency: detail?.currency,
      feeAmount: detail ? cents(detail.fee) : undefined,
      netAmount: detail ? cents(detail.net) : undefined,
      paidAt: new Date(`${payment.date.replace(' ', 'T')}+05:30`),
    });
  }
}
