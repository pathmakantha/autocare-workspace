/**
 * Admin accounts are listed by email in ADMIN_EMAILS (comma-separated) on the server only.
 * Nothing in the client decides who is an admin: the app just hides or shows the
 * dashboard link, and every admin endpoint checks this list again.
 */
export const adminEmails: ReadonlySet<string> = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

export function isAdminEmail(email: string | null | undefined) {
  return Boolean(email && adminEmails.has(email.trim().toLowerCase()));
}

// Existing deployments have a single owner allowlist. An explicit SUPER_ADMIN_EMAILS
// narrows mutation permissions; an empty configured value disables all mutations.
const superAdmins = new Set((process.env.SUPER_ADMIN_EMAILS ?? process.env.ADMIN_EMAILS ?? '')
  .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));

export function isSuperAdminEmail(email: string | null | undefined) {
  return isAdminEmail(email) && Boolean(email && superAdmins.has(email.trim().toLowerCase()));
}
