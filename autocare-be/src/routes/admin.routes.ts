import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { requireAdmin, requireSuperAdmin } from '../middleware/admin.middleware';
import { adminStats } from '../controllers/admin.controller';
import { listAdminUsers, getAdminUser, changeAdminUserPlan, changeAdminUserStatus, adminPasswordReset, listAdminPlans, updateAdminPlan } from '../controllers/adminUsers.controller';
import { forgotPasswordLimiter } from '../middleware/rateLimit.middleware';

const router = Router();
router.use(requireAuth, requireAdmin, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/stats', asyncHandler(adminStats));
router.get('/users', asyncHandler(listAdminUsers));
router.get('/users/:id', asyncHandler(getAdminUser));
router.patch('/users/:id/plan', requireSuperAdmin, asyncHandler(changeAdminUserPlan));
router.patch('/users/:id/status', requireSuperAdmin, asyncHandler(changeAdminUserStatus));
router.post('/users/:id/password-reset', requireSuperAdmin, forgotPasswordLimiter, asyncHandler(adminPasswordReset));
router.get('/plans', asyncHandler(listAdminPlans));
router.patch('/plans/:id', requireSuperAdmin, asyncHandler(updateAdminPlan));
export default router;
