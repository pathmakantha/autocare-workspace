import { STAGING_API_HOST, webOrigin } from '../utils/webOrigin';

/** The riyalog-staging-api project on Vercel. An identifier, not a secret. */
const STAGING_PROJECT_ID = 'prj_Zc0RGknoTuiQ1LegdZ3R4dA2sYv7';
const STAGING_WEB_ORIGIN = 'https://stag.riyalog.com';

/**
 * Whether this process is the staging API, which answers only people who passed Cloudflare Access.
 *
 * Any one sign of staging is enough to turn the check on, and then every sign has to agree or the
 * API refuses to start. So a variable that is missing or renamed stops staging instead of opening
 * it, and the flag set by mistake on another project cannot go unnoticed. Production has none of
 * the signs and is not affected.
 */
export function stagingAccessRequired(): boolean {
  const { env } = process;
  const flag = env.STAGING_ACCESS_REQUIRED?.trim() === 'true';
  const url = env.VERCEL_PROJECT_PRODUCTION_URL;
  const id = env.VERCEL_PROJECT_ID;
  if (!flag && url !== STAGING_API_HOST && id !== STAGING_PROJECT_ID) return false;

  const problems = [
    !flag && 'STAGING_ACCESS_REQUIRED must be "true"',
    url !== STAGING_API_HOST && `VERCEL_PROJECT_PRODUCTION_URL must be ${STAGING_API_HOST}`,
    id !== undefined && id !== STAGING_PROJECT_ID && 'VERCEL_PROJECT_ID is another project',
    webOrigin().origin !== STAGING_WEB_ORIGIN && `RIYALOG_WEB_ORIGIN must be ${STAGING_WEB_ORIGIN}`,
  ].filter(Boolean);
  if (problems.length) throw new Error(`Staging access protection: ${problems.join('; ')}`);
  return true;
}

export interface StagingAccessConfig { issuer: string; audience: string; emails: ReadonlySet<string> }

/** Null when anything is missing or malformed. Every protected request is then refused. */
export function stagingAccessConfig(): StagingAccessConfig | null {
  const { env } = process;
  const team = env.CF_ACCESS_TEAM_DOMAIN?.trim().toLowerCase() ?? '';
  const audience = env.STAGING_ACCESS_AUD?.trim() ?? '';
  const emails = (env.STAGING_ACCESS_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase());
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !/^[0-9a-f]{64}$/.test(audience)) return null;
  // The admin site is another Access application, with its own policy.
  if (audience === env.CF_ACCESS_AUD?.trim()) return null;
  // Exactly two people. A longer list, a wildcard or a domain is a mistake, not a wider policy.
  if (emails.length !== 2 || new Set(emails).size !== 2 || !emails.every((email) => /^[^\s@*,]+@[^\s@*,]+\.[^\s@*,]+$/.test(email))) return null;
  return { issuer: `https://${team}`, audience, emails: new Set(emails) };
}
