export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  /** False for accounts created via Google that have not chosen a password yet. */
  hasPassword?: boolean;
  /** Set by the API for accounts in ADMIN_EMAILS; only shows the dashboard link. */
  isAdmin?: boolean;
}
