import type { Request, RequestHandler } from 'express';
import { accessEmail, ACCESS_HEADER, adminWebConfig, verifiedEmail } from '../admin/access';
import { AccessKeysUnavailable } from '../admin/accessKeys';
import { dodoConfig } from '../billing/dodo';
import { payHereConfig } from '../billing/payhere';
import { prepaidCallbackEnabled } from '../controllers/prepaid.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { stagingAccessConfig, stagingAccessRequired, type StagingAccessConfig } from './config';

/** Set by the staging Worker (autocare-fe/cloudflare/staging-api.js), which drops any copy a client sends. */
export const STAGING_ACCESS_HEADER = 'x-riyalog-staging-access-token';
export const STAGING_COUNTRY_HEADER = 'x-riyalog-staging-country';

const MAX_SESSION = '8h';

/**
 * Requests from machines that cannot sign in to Access. Each route proves the caller itself, with
 * a provider signature or CRON_SECRET, and is open only while that proof is configured. Matched
 * by exact method and path: no prefixes, other spellings or trailing slashes.
 */
const MACHINE_ROUTES = new Map<string, () => boolean>([
  ['POST /api/billing/dodo/webhook', () => dodoConfig()?.test === true],
  ['POST /api/billing/payhere/sandbox/notify', () => payHereConfig('sandbox') !== null],
  ['POST /api/billing/lite/notify', prepaidCallbackEnabled],
  ['GET /api/jobs/reminder-emails', () => Boolean(process.env.CRON_SECRET)],
]);
const isMachineRequest = (req: Request) => MACHINE_ROUTES.get(`${req.method} ${req.path}`)?.() === true;

/**
 * admin-stag.riyalog.com is a different Access application and its Worker calls this API too. Its
 * token is accepted for admin endpoints only, where the admin session is checked as well.
 */
async function adminSiteEmail(req: Request) {
  const config = /^\/api\/admin(?:\/|$)/.test(req.path) && req.get(ACCESS_HEADER) ? adminWebConfig() : null;
  return config && !config.devEmail ? accessEmail(req, config) : null;
}

async function allowed(req: Request, config: StagingAccessConfig) {
  const email = await verifiedEmail(req.get(STAGING_ACCESS_HEADER), { ...config, maxAge: MAX_SESSION });
  if (email && config.emails.has(email)) {
    // Vercel sees the Worker's address, so the visitor's country comes from Cloudflare.
    const country = req.get(STAGING_COUNTRY_HEADER);
    if (country && /^[A-Z]{2}$/.test(country)) req.headers['x-vercel-ip-country'] = country;
    return true;
  }
  const admin = await adminSiteEmail(req);
  return admin !== null && config.emails.has(admin);
}

/**
 * The check in front of the whole staging API, or null on every other deployment. It only decides
 * who may reach staging: RiyaLog's own sign-in still applies behind it.
 *
 * Refusals are 403, never 401, because the app answers a 401 by dropping the RiyaLog session.
 */
export function stagingAccessGate(): RequestHandler | null {
  if (!stagingAccessRequired()) return null;
  const config = stagingAccessConfig();
  if (!config) console.error('[staging] Access configuration is missing or malformed: protected requests are refused');

  return asyncHandler(async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (isMachineRequest(req)) return next();
    if (!config) return res.status(503).json({ code: 'access_unavailable', message: 'Staging is unavailable' });
    try {
      if (!(await allowed(req, config))) return res.status(403).json({ code: 'access_required', message: 'Staging access required' });
    } catch (error) {
      if (!(error instanceof AccessKeysUnavailable)) throw error;
      return res.status(503).json({ code: 'access_unavailable', message: 'Staging is unavailable' });
    }
    delete req.headers[STAGING_ACCESS_HEADER];
    next();
  });
}
