import express, { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { walletLimiter } from '../middleware/rateLimit.middleware';
import { createApplePass, createGooglePass, walletLogo, walletStatus } from '../controllers/wallet.controller';

/**
 * Wallet passes need no account: guests keep their data on the device, and the pass is
 * built only from what the request carries. Nothing is stored, so there is nothing to
 * scope to a user; the rate limit is what stops the endpoints being abused.
 */
const router = Router();

router.get('/status', walletStatus);
router.get('/assets/logo.png', walletLogo);
router.post('/apple', walletLimiter, express.urlencoded({ extended: false, limit: '10kb' }), asyncHandler(createApplePass));
router.post('/google', walletLimiter, asyncHandler(createGooglePass));

export default router;
