import { Router, urlencoded } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { cancelProCheckout, payHereNotify, proCheckoutStatus, startProCheckout } from '../controllers/proCheckout.controller';

const router = Router();
router.get('/pro', requireAuth, asyncHandler(proCheckoutStatus));
router.post('/pro', requireAuth, asyncHandler(startProCheckout));
router.delete('/pro', requireAuth, asyncHandler(cancelProCheckout));
router.post('/payhere/:mode/notify', urlencoded({ extended: false, limit: '12kb', parameterLimit: 45 }), asyncHandler(payHereNotify));
export default router;
