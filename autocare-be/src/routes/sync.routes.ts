import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth.middleware';
import {
  createFuelLog,
  deleteFuelLog,
  deleteFuelPass,
  getPreferences,
  listFuelLogs,
  listFuelPasses,
  putFuelPass,
  putPreferences,
} from '../controllers/sync.controller';

/** Mounted at /api. Auth is per route for the same reason as overview.routes.ts. */
const router = Router();
router.get('/preferences', requireAuth, asyncHandler(getPreferences));
router.put('/preferences', requireAuth, asyncHandler(putPreferences));
router.get('/fuel-logs', requireAuth, asyncHandler(listFuelLogs));
router.post('/fuel-logs', requireAuth, asyncHandler(createFuelLog));
router.delete('/fuel-logs/:id', requireAuth, asyncHandler(deleteFuelLog));
router.get('/fuel-passes', requireAuth, asyncHandler(listFuelPasses));
router.put('/fuel-passes/:vehicleId', requireAuth, asyncHandler(putFuelPass));
router.delete('/fuel-passes/:vehicleId', requireAuth, asyncHandler(deleteFuelPass));

export default router;
