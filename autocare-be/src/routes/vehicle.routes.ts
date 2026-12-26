import { confirmScan } from '../controllers/scan.controller';
import { Router, json } from 'express';
import { uploadLimiter, vehicleInviteLimiter } from '../middleware/rateLimit.middleware';
import { vehiclePlan } from '../utils/vehiclePlan';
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
import { acceptVehicleShare, inviteVehicleShare, listOwnedSharingStatus, listSharedVehicles, listVehicleShares, revokeVehicleShare } from '../controllers/vehicleShare.controller';
import maintenanceRouter from './maintenance.routes';
import documentRouter from './document.routes';
import reminderRouter from './reminder.routes';
import expenseRouter from './expense.routes';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(listVehicles));
router.post('/', asyncHandler(createVehicle));
router.get('/share-status', asyncHandler(listOwnedSharingStatus));
router.get('/shared', asyncHandler(listSharedVehicles));
router.post('/shared/accept', asyncHandler(acceptVehicleShare));
router.get('/:id/shares', asyncHandler(listVehicleShares));
router.post('/:id/shares', vehicleInviteLimiter, asyncHandler(inviteVehicleShare));
router.delete('/:id/shares/:shareId', asyncHandler(revokeVehicleShare));

router.use('/:id', asyncHandler(async (req, res, next) => {
  const plan = await vehiclePlan(req.userId!);
  if (plan.ids.includes(req.params.id) && !plan.unlocked.includes(req.params.id)) {
    return res.status(403).json({ code: 'VEHICLE_LOCKED', message: 'This vehicle is locked on your current plan' });
  }
  next();
}));
router.post('/:id/scan-confirmations', uploadLimiter, json({ limit: '4mb' }), asyncHandler(confirmScan));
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
