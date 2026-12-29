import { ErrorRequestHandler, RequestHandler, Router } from 'express';
import { AccessKeysUnavailable } from '../admin/accessKeys';
import { AdminError } from '../admin/authority';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAdminIdentity, requireSuperAdmin } from '../middleware/admin.middleware';
import { adminStats } from '../controllers/admin.controller';
import { listAdminUsers, getAdminUser, changeAdminUserPlan, changeAdminUserStatus, adminPasswordReset, listAdminPlans, updateAdminPlan } from '../controllers/adminUsers.controller';
import {
  billingHealth, billingSummary, getPayouts, listAudit, listEvents, listPayments, listSubscriptions, retryEvent, reviewEvent, syncCheckout,
} from '../controllers/adminBilling.controller';
import { listDropOffs } from '../controllers/adminDropOffs.controller';
import { listFeedback } from '../controllers/adminFeedback.controller';
import { currentSession, listSessions, revokeSession, signIn, signOut } from '../controllers/adminSession.controller';
import { adminSettings } from '../controllers/adminSettings.controller';
import { adminExperience, updateAdminExperience } from '../controllers/experience.controller';
import { adminSignInLimiter, billingLimiter, forgotPasswordLimiter } from '../middleware/rateLimit.middleware';

const router = Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

// Sign-in for the separate admin site. These check Cloudflare Access themselves.
router.get('/session', asyncHandler(currentSession));
router.post('/session', adminSignInLimiter, asyncHandler(signIn));
router.delete('/session', asyncHandler(signOut));

router.use(requireAdminIdentity);
router.get('/sessions', asyncHandler(listSessions));
router.post('/sessions/:id/revoke', requireSuperAdmin, asyncHandler(revokeSession));
router.get('/settings', asyncHandler(adminSettings));
router.get('/stats', asyncHandler(adminStats));
router.get('/drop-offs', asyncHandler(listDropOffs));
router.get('/feedback', asyncHandler(listFeedback));
router.get('/users', asyncHandler(listAdminUsers));
router.get('/users/:id', asyncHandler(getAdminUser));
router.patch('/users/:id/plan', requireSuperAdmin, asyncHandler(changeAdminUserPlan));
router.patch('/users/:id/status', requireSuperAdmin, asyncHandler(changeAdminUserStatus));
router.post('/users/:id/password-reset', requireSuperAdmin, forgotPasswordLimiter, asyncHandler(adminPasswordReset));
router.get('/plans', asyncHandler(listAdminPlans));
router.get('/experience', asyncHandler(adminExperience));
router.patch('/experience', requireSuperAdmin, asyncHandler(updateAdminExperience));
router.patch('/plans/:id', requireSuperAdmin, asyncHandler(updateAdminPlan));
router.get('/billing/summary', asyncHandler(billingSummary));
router.get('/billing/subscriptions', asyncHandler(listSubscriptions));
router.post('/billing/subscriptions/:id/sync', requireSuperAdmin, billingLimiter, asyncHandler(syncCheckout));
router.get('/billing/payments', asyncHandler(listPayments));
router.get('/billing/payouts', asyncHandler(getPayouts));
router.get('/billing/health', asyncHandler(billingHealth));
router.get('/billing/events', asyncHandler(listEvents));
router.post('/billing/events/:mode/:id/retry', requireSuperAdmin, billingLimiter, asyncHandler(retryEvent));
router.post('/billing/events/:mode/:id/review', requireSuperAdmin, asyncHandler(reviewEvent));
router.get('/audit', asyncHandler(listAudit));

// The same lists with the filters in the body. A searched name or email then stays out of the
// URL, which Vercel and Cloudflare write to their request logs.
const filtersFromBody: RequestHandler = (req, _res, next) => { req.query = req.body ?? {}; next(); };
router.post('/users/search', filtersFromBody, asyncHandler(listAdminUsers));
router.post('/billing/subscriptions/search', filtersFromBody, asyncHandler(listSubscriptions));
router.post('/billing/payments/search', filtersFromBody, asyncHandler(listPayments));
router.post('/billing/events/search', filtersFromBody, asyncHandler(listEvents));
router.post('/audit/search', filtersFromBody, asyncHandler(listAudit));
router.post('/feedback/search', filtersFromBody, asyncHandler(listFeedback));

const adminErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof AdminError) return res.status(error.status).json({ code: error.code, message: error.message });
  if (error instanceof AccessKeysUnavailable) return res.status(503).json({ code: 'access_unavailable', message: 'Cloudflare Access could not be checked. Try again in a moment.' });
  next(error);
};
router.use(adminErrors);
export default router;
