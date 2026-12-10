import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { testEmailLimiter } from '../middleware/rateLimit.middleware';
import {
  getPreferences,
  sendTestEmail,
  unsubscribe,
  unsubscribePage,
  updatePreferences,
} from '../controllers/notification.controller';

/** Mounted at /api/notifications. */
const router = Router();

router.get('/preferences', requireAuth, asyncHandler(getPreferences));
router.patch('/preferences', requireAuth, asyncHandler(updatePreferences));
router.post('/test', requireAuth, testEmailLimiter, asyncHandler(sendTestEmail));

// No session here: these are opened from an email, and authorised by the signed token.
router.get('/unsubscribe', asyncHandler(unsubscribePage));
router.post('/unsubscribe', asyncHandler(unsubscribe));

export default router;
