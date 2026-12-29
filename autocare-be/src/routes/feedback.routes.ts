import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { feedbackLimiter } from '../middleware/rateLimit.middleware';
import { submitFeedback } from '../controllers/feedback.controller';

const router = Router();
// Guests send no Authorization header. A header that is present must be valid, so a
// revoked session is reported instead of being recorded as a guest.
router.post(
  '/',
  feedbackLimiter,
  (req, res, next) => (req.headers.authorization ? requireAuth(req, res, next) : next()),
  asyncHandler(submitFeedback)
);
export default router;
