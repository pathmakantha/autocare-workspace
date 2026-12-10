import { Router, json } from 'express';
import { uploadLimiter } from '../middleware/rateLimit.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  createVehicle,
  deleteVehicle,
  getVehicle,
  listVehicles,
  removeVehiclePhoto,
  setVehiclePhoto,
  updateVehicle,
} from '../controllers/vehicle.controller';
import { requireAuth } from '../middleware/auth.middleware';
import maintenanceRouter from './maintenance.routes';
import documentRouter from './document.routes';
import reminderRouter from './reminder.routes';
import expenseRouter from './expense.routes';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(listVehicles));
router.post('/', asyncHandler(createVehicle));
router.get('/:id', asyncHandler(getVehicle));
router.patch('/:id', asyncHandler(updateVehicle));
router.delete('/:id', asyncHandler(deleteVehicle));

// The photo is resized on the device before upload, so a small body limit is enough.
router.post('/:id/photo', uploadLimiter, json({ limit: '512kb', strict: true }), asyncHandler(setVehiclePhoto));
router.delete('/:id/photo', asyncHandler(removeVehiclePhoto));

// Nested maintenance records: /api/vehicles/:vehicleId/records
router.use('/:vehicleId/records', maintenanceRouter);

// Nested documents: /api/vehicles/:vehicleId/documents
router.use('/:vehicleId/documents', documentRouter);

// Nested reminders and expenses: /api/vehicles/:vehicleId/{reminders,expenses}
router.use('/:vehicleId/reminders', reminderRouter);
router.use('/:vehicleId/expenses', expenseRouter);

export default router;
