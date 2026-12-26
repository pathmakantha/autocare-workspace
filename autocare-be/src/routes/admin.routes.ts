import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { requireAdmin, requireSuperAdmin } from '../middleware/admin.middleware';
import { adminStats } from '../controllers/admin.controller';
import { listAdminUsers, getAdminUser, changeAdminUserPlan, changeAdminUserStatus, adminPasswordReset, listAdminPlans, updateAdminPlan } from '../controllers/adminUsers.controller';
import {
  billingHealth, billingSummary, getPayouts, listAudit, listEvents, listPayments, listSubscriptions, retryEvent, reviewEvent, syncCheckout,
} from '../controllers/adminBilling.controller';
import { listDropOffs } from '../controllers/adminDropOffs.controller';
import { billingLimiter, forgotPasswordLimiter } from '../middleware/rateLimit.middleware';

const router = Router();
router.use(requireAuth, requireAdmin, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/stats', asyncHandler(adminStats));
router.get('/drop-offs', asyncHandler(listDropOffs));
router.get('/users', asyncHandler(listAdminUsers));
router.get('/users/:id', asyncHandler(getAdminUser));
router.patch('/users/:id/plan', requireSuperAdmin, asyncHandler(changeAdminUserPlan));
router.patch('/users/:id/status', requireSuperAdmin, asyncHandler(changeAdminUserStatus));
router.post('/users/:id/password-reset', requireSuperAdmin, forgotPasswordLimiter, asyncHandler(adminPasswordReset));
router.get('/plans', asyncHandler(listAdminPlans));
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
export default router;
