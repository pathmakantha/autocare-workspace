import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { adminStats } from '../controllers/admin.controller';

const router = Router();
router.get('/stats', requireAuth, requireAdmin, asyncHandler(adminStats));
export default router;
