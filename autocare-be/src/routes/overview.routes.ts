import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import { listAllReminders } from '../controllers/reminder.controller';
import { listAllExpenses } from '../controllers/expense.controller';
import { listAllRecords } from '../controllers/maintenance.controller';

/**
 * Account-wide lists. The dashboard, reminders and reports screens need data across
 * every vehicle; fetching per vehicle would cost one round trip per car.
 */
const router = Router();
// Auth is applied per route, not with router.use: this router is mounted at /api, and a
// blanket guard would turn every unknown /api path into a 401 instead of a 404.
router.get('/reminders', requireAuth, asyncHandler(listAllReminders));
router.get('/expenses', requireAuth, asyncHandler(listAllExpenses));
router.get('/records', requireAuth, asyncHandler(listAllRecords));

export default router;
