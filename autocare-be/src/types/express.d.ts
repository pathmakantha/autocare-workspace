import { JwtPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      /** Set by requireAdmin, for the audit log. */
      adminEmail?: string;
    }
  }
}

export {};
