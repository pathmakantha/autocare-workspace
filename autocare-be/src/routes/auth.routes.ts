import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  deleteAccount,
  googleAuth,
  login,
  logoutAll,
  me,
  register,
  updateMe,
} from '../controllers/auth.controller';
import {
  forgotPassword,
  resetPassword,
  setPassword,
  verifyResetCode,
} from '../controllers/password.controller';
import { requireAuth } from '../middleware/auth.middleware';
import {
  credentialIpLimiter,
  forgotPasswordLimiter,
  loginLimiter,
  registerLimiter,
  resetPasswordLimiter,
  verifyCodeLimiter,
} from '../middleware/rateLimit.middleware';

const router = Router();

// Every unauthenticated credential endpoint is rate limited: these are the only routes
// where an attacker gets unlimited free guesses at something worth guessing.
router.post('/register', registerLimiter, asyncHandler(register));
router.post('/login', loginLimiter, asyncHandler(login));
router.post('/google', credentialIpLimiter, asyncHandler(googleAuth));
router.get('/me', requireAuth, asyncHandler(me));
router.patch('/me', requireAuth, asyncHandler(updateMe));
// Permanent account deletion. Rate limited like login because it checks a password.
router.delete('/me', requireAuth, credentialIpLimiter, asyncHandler(deleteAccount));

// Password reset: request a code, trade the code for a short-lived token, then use that
// token (not the code) to set the new password.
router.post('/forgot-password', forgotPasswordLimiter, asyncHandler(forgotPassword));
router.post('/verify-reset-code', verifyCodeLimiter, asyncHandler(verifyResetCode));
router.post('/reset-password', resetPasswordLimiter, asyncHandler(resetPassword));

// First-time password for accounts created through Google sign-in.
router.post('/set-password', requireAuth, asyncHandler(setPassword));

// Revokes every session token for the account (used by "sign out of all devices").
router.post('/logout-all', requireAuth, asyncHandler(logoutAll));

export default router;
