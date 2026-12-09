import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  createVehicle,
  deleteVehicle,
  getVehicle,
  listVehicles,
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

// Nested maintenance records: /api/vehicles/:vehicleId/records
router.use('/:vehicleId/records', maintenanceRouter);

// Nested documents: /api/vehicles/:vehicleId/documents
router.use('/:vehicleId/documents', documentRouter);

// Nested reminders and expenses: /api/vehicles/:vehicleId/{reminders,expenses}
router.use('/:vehicleId/reminders', reminderRouter);
router.use('/:vehicleId/expenses', expenseRouter);

export default router;
