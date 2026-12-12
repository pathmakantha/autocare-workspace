/**
 * Admin accounts are listed by email in ADMIN_EMAILS (comma-separated) on the server only.
 * Nothing in the client decides who is an admin: the app just hides or shows the
 * dashboard link, and every admin endpoint checks this list again.
 */
const adminEmails = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

export function isAdminEmail(email: string | null | undefined) {
  return Boolean(email && adminEmails.has(email.trim().toLowerCase()));
}
