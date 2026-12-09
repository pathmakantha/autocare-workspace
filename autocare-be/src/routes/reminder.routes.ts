import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { createReminder, deleteReminder, updateReminder } from '../controllers/reminder.controller';

/** Nested under /api/vehicles/:vehicleId/reminders (auth is applied by the parent router). */
const router = Router({ mergeParams: true });

router.post('/', asyncHandler(createReminder));
router.patch('/:reminderId', asyncHandler(updateReminder));
router.delete('/:reminderId', asyncHandler(deleteReminder));

export default router;
