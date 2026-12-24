import { createAction } from '@reduxjs/toolkit';
import type { SavedScan } from '@/scan/confirmation';

// All four reducers consume the same action, including the guest snapshot subscriber.
export const scanSaved = createAction<SavedScan>('scan/saved');
