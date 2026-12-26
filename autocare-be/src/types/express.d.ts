import { JwtPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      /** Set by requireAdmin, for the audit log. */
      adminEmail?: string;
      /** Set when the request came from the admin site (cookie session), not the app. */
      adminSessionId?: string;
    }
  }
}

export {};
