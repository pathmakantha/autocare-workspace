export const STAGING_API_HOST = 'riyalog-staging-api.vercel.app';

/** True on the separate staging API project, which has its own database. */
export function isStagingDeployment() {
  return process.env.VERCEL_PROJECT_PRODUCTION_URL === STAGING_API_HOST;
}

/** Origin of the web app that belongs to this API. */
export function webOrigin() {
  const configuredOrigin = process.env.RIYALOG_WEB_ORIGIN?.trim();
  const defaultOrigin = isStagingDeployment() ? 'https://stag.riyalog.com' : 'https://riyalog.com';
  const origin = new URL(configuredOrigin || defaultOrigin);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('RIYALOG_WEB_ORIGIN must be an HTTP(S) origin');
  }
  return origin;
}
