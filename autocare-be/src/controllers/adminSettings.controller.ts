import type { Request, Response } from 'express';
import prisma from '../prisma';
import env from '../config/env';
import { adminWebConfig } from '../admin/access';
import { IDLE_MINUTES, SESSION_HOURS } from '../admin/session';
import { dodoConfig, dodoProductId } from '../billing/dodo';
import { defaultEnvironment } from '../billing/environment';
import { payHereConfig } from '../billing/payhere';
import { BILLING_PERIODS, PAID_PLANS, PLAN_PRICES } from '../billing/plans';
import { accessOnly } from '../middleware/admin.middleware';
import { adminEmails, isSuperAdminEmail } from '../utils/admin';
import { isMailConfigured } from '../utils/mailer';
import { webOrigin } from '../utils/webOrigin';

const isSet = (...names: string[]) => names.every((name) => !!process.env[name]?.trim());

/** GET /api/admin/settings — what is configured. Secrets are reported as set or not set, never shown. */
export async function adminSettings(req: Request, res: Response) {
  const web = adminWebConfig();
  const dodo = dodoConfig();
  const accounts = await prisma.user.findMany({ where: { email: { in: [...adminEmails] } }, select: { email: true, suspendedAt: true } });
  const checkoutMode = process.env.PAYHERE_CHECKOUT_MODE;
  res.json({
    environment: defaultEnvironment(),
    canManage: isSuperAdminEmail(req.adminEmail),
    access: {
      origin: web?.origin ?? null, configured: !!web && !web.devEmail, development: !!web?.devEmail, issuer: web && !web.devEmail ? web.issuer : null,
      accessOnly: accessOnly(), sessionHours: SESSION_HOURS, idleMinutes: IDLE_MINUTES,
    },
    admins: [...adminEmails].map((email) => {
      const account = accounts.find((row) => row.email === email);
      return { email, canManage: isSuperAdminEmail(email), account: !account ? 'missing' : account.suspendedAt ? 'suspended' : 'active' };
    }),
    origins: { app: webOrigin().origin, cors: env.corsOrigins },
    integrations: [
      { id: 'dodo', on: !!dodo, detail: dodo ? (dodo.test ? 'test' : 'live') : null },
      { id: 'payhere_live', on: !!payHereConfig('live'), detail: null },
      { id: 'payhere_sandbox', on: !!payHereConfig('sandbox'), detail: null },
      { id: 'payhere_checkout', on: checkoutMode === 'live' || checkoutMode === 'sandbox', detail: checkoutMode === 'live' || checkoutMode === 'sandbox' ? checkoutMode : null },
      { id: 'email', on: isMailConfigured, detail: null },
      { id: 'google_sign_in', on: isSet('FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'), detail: null },
      { id: 'traffic', on: isSet('CLOUDFLARE_ANALYTICS_TOKEN', 'CLOUDFLARE_ZONE_ID'), detail: null },
      { id: 'reminder_job', on: isSet('CRON_SECRET'), detail: null },
    ],
    prices: Object.entries(PLAN_PRICES).flatMap(([currency, plans]) => PAID_PLANS.map((plan) => ({ currency, plan, ...plans[plan] }))),
    onSale: PAID_PLANS.flatMap((plan) => BILLING_PERIODS.map((period) => ({ plan, period, on: !!dodo && !!dodoProductId(plan, period) }))),
  });
}
