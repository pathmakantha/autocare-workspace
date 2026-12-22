import { renderEmail } from './emailTemplate';

export function vehicleInvitationEmail(code: string) {
  const configuredOrigin = process.env.RIYALOG_WEB_ORIGIN?.trim();
  const defaultOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL === 'riyalog-staging-api.vercel.app'
    ? 'https://stag.riyalog.com'
    : 'https://riyalog.com';
  const origin = new URL(configuredOrigin || defaultOrigin);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('RIYALOG_WEB_ORIGIN must be an HTTP(S) origin');
  }

  const url = new URL('/vehicles', origin).href;
  const note = 'This code expires after 7 days.';
  return {
    subject: 'You have a RiyaLog vehicle invitation',
    text: [
      'Someone has invited you to a vehicle on RiyaLog.',
      `Open ${url} and sign in with this email address.`,
      'Choose Accept invitation and enter this code:',
      code,
      note,
    ].join('\n\n'),
    html: renderEmail({
      title: 'Vehicle invitation',
      description: 'Sign in with this email address, then choose Accept invitation and enter the code below.',
      preview: 'Someone invited you to a vehicle on RiyaLog.',
      code,
      action: { label: 'Open Vehicles', url },
      note,
    }),
  };
}
