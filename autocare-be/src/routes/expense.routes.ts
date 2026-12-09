import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { createExpense, deleteExpense, updateExpense } from '../controllers/expense.controller';

/** Nested under /api/vehicles/:vehicleId/expenses (auth is applied by the parent router). */
const router = Router({ mergeParams: true });

router.post('/', asyncHandler(createExpense));
router.patch('/:expenseId', asyncHandler(updateExpense));
router.delete('/:expenseId', asyncHandler(deleteExpense));

export default router;
