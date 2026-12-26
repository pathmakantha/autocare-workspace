import { renderEmail } from './emailTemplate';
import { webOrigin } from './webOrigin';

export function vehicleInvitationEmail(code: string) {
  const url = new URL('/vehicles', webOrigin()).href;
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
