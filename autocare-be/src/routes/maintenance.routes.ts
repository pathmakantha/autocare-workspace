import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { createRecord, deleteRecord, listRecords, updateRecord } from '../controllers/maintenance.controller';

const router = Router({ mergeParams: true });

router.get('/', asyncHandler(listRecords));
router.post('/', asyncHandler(createRecord));
router.patch('/:recordId', asyncHandler(updateRecord));
router.delete('/:recordId', asyncHandler(deleteRecord));

export default router;
