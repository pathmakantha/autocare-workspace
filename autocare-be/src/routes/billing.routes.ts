import { raw, Router, urlencoded } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { billingAccountLimiter, billingLimiter, contactLimiter } from '../middleware/rateLimit.middleware';
import { requestBusinessPrice } from '../controllers/businessRequest.controller';
import { resumeDodoSubscription, changeDodoPlan, cancelDodoSubscription, choosePlan, dodoStatus, dodoWebhook, planPrices, startDodoCheckout, syncDodo } from '../controllers/dodo.controller';
import { cancelProCheckout, payHereNotify, proCheckoutStatus, startProCheckout } from '../controllers/proCheckout.controller';
import { experience } from '../controllers/experience.controller';

import { prepaidNotify, prepaidStatus, simulatePrepaid, startPrepaid } from '../controllers/prepaid.controller';

const router = Router();
router.get('/lite', requireAuth, asyncHandler(prepaidStatus));
router.post('/lite', requireAuth, asyncHandler(startPrepaid));
router.post('/lite/simulate', requireAuth, asyncHandler(simulatePrepaid));
router.post('/lite/notify', urlencoded({ extended: false, limit: '12kb', parameterLimit: 45 }), asyncHandler(prepaidNotify));
router.get('/experience', requireAuth, asyncHandler(experience));
router.get('/pro', requireAuth, asyncHandler(proCheckoutStatus));
router.post('/pro', requireAuth, asyncHandler(startProCheckout));
router.delete('/pro', requireAuth, asyncHandler(cancelProCheckout));
router.post('/payhere/:mode/notify', urlencoded({ extended: false, limit: '12kb', parameterLimit: 45 }), asyncHandler(payHereNotify));

router.get('/prices', asyncHandler(planPrices));
router.post('/business-request', contactLimiter, requireAuth, asyncHandler(requestBusinessPrice));
router.get('/dodo', requireAuth, asyncHandler(dodoStatus));
router.post('/dodo/interest', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(choosePlan));
router.post('/dodo/checkout', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(startDodoCheckout));
router.post('/dodo/resume', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(resumeDodoSubscription));
router.post('/dodo/change-plan', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(changeDodoPlan));
router.post('/dodo/sync', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(syncDodo));
router.delete('/dodo', billingLimiter, requireAuth, billingAccountLimiter, asyncHandler(cancelDodoSubscription));
router.post('/dodo/webhook', raw({ type: () => true, limit: '512kb' }), asyncHandler(dodoWebhook));
export default router;
