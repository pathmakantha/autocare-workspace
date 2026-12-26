import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { planPrice } from './plans';
import { isStagingDeployment } from '../utils/webOrigin';

export const PRO_AMOUNT = planPrice('LKR', 'home', 'month').toFixed(2);
export const PRO_CURRENCY = 'LKR';
/** Home was sold at LKR 990 before; subscriptions started then keep renewing at that price. */
const PRO_AMOUNTS = [Number(PRO_AMOUNT), 990];
export const isProAmount = (amount: number) => PRO_AMOUNTS.includes(amount);
export const PRO_RECURRENCE = '1 Month';
export type PayHereMode = 'sandbox' | 'live';

export function payHereConfig(mode: string | undefined) {
  if (mode !== 'sandbox' && mode !== 'live') return null;
  // Sandbox payments must never grant access on a production deployment.
  if (mode === 'sandbox' && !isStagingDeployment() &&
      (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === 'production')) return null;
  const prefix = `PAYHERE_${mode.toUpperCase()}`;
  const merchantId = process.env[`${prefix}_MERCHANT_ID`];
  const secret = process.env[`${prefix}_MERCHANT_SECRET`];
  const appId = process.env[`${prefix}_APP_ID`];
  const appSecret = process.env[`${prefix}_APP_SECRET`];
  if (!merchantId || !secret || !appId || !appSecret) return null;
  const host = mode === 'live' ? 'https://www.payhere.lk' : 'https://sandbox.payhere.lk';
  return { mode, merchantId, secret, appId, appSecret, host };
}

export type PayHereConfig = NonNullable<ReturnType<typeof payHereConfig>>;

const md5 = (value: string) => createHash('md5').update(value).digest('hex').toUpperCase();

export function checkoutHash(config: Pick<PayHereConfig, 'merchantId' | 'secret'>, orderId: string, amount = PRO_AMOUNT) {
  return md5(config.merchantId + orderId + amount + PRO_CURRENCY + md5(config.secret));
}

export function validNotification(config: Pick<PayHereConfig, 'merchantId' | 'secret'>, orderId: string, amount: string, currency: string, status: string, signature: string) {
  if (!/^[0-9a-f]{32}$/i.test(signature)) return false;
  const expected = md5(config.merchantId + orderId + amount + currency + status + md5(config.secret));
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
}

const tokenResponse = z.object({ access_token: z.string().min(1), expires_in: z.coerce.number().positive() });
const accessTokens = new Map<string, { value: string; expiresAt: number }>();

async function merchantAccess(config: PayHereConfig) {
  const key = config.mode;
  const cached = accessTokens.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const response = await fetch(`${config.host}/merchant/v1/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.appId}:${config.appSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('PayHere merchant authorization failed');
  const token = tokenResponse.parse(await response.json());
  accessTokens.set(key, { value: token.access_token, expiresAt: Date.now() + Math.max(0, token.expires_in - 30) * 1000 });
  return token.access_token;
}

export async function merchantRequest(config: PayHereConfig, path: string, body?: object) {
  const token = await merchantAccess(config);
  const response = await fetch(`${config.host}/merchant/v1/subscription${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(6000),
  });
  if (response.status === 401) accessTokens.delete(config.mode);
  if (!response.ok) throw new Error('PayHere merchant request failed');
  const result = z.object({ status: z.coerce.number(), data: z.unknown() }).parse(await response.json());
  if (result.status !== 1) throw new Error('PayHere merchant request rejected');
  return result.data;
}

const providerPayment = z.object({
  order_id: z.string(), status: z.string(), currency: z.string(), amount: z.coerce.number(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
});

export function paidCoverage(orderId: string, raw: unknown) {
  const payments = z.array(providerPayment).parse(raw);
  const paidDates = payments
    .filter((p) => p.order_id === orderId && p.status === 'RECEIVED' && p.currency === PRO_CURRENCY && isProAmount(p.amount))
    .map((p) => new Date(`${p.date.replace(' ', 'T')}+05:30`))
    .filter((date) => Number.isFinite(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  const latest = paidDates[0];
  if (!latest) return null;
  // Add a calendar month in Colombo, clamping end-of-month billing dates.
  const offset = 330 * 60_000;
  const local = new Date(latest.getTime() + offset);
  const day = local.getUTCDate();
  local.setUTCDate(1);
  local.setUTCMonth(local.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
  local.setUTCDate(Math.min(day, lastDay));
  return new Date(local.getTime() - offset);
}
