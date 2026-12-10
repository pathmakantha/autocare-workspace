import { Router, json } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from '../controllers/document.controller';
import { uploadLimiter } from '../middleware/rateLimit.middleware';
import { MAX_DOCUMENT_BYTES } from '../utils/validation';

const router = Router({ mergeParams: true });

/**
 * Document creation is the only endpoint that carries a real payload (a photographed
 * document as a base64 data URI), so the larger body limit lives here instead of
 * being granted to the whole API. base64 inflates by ~4/3, plus headroom for the
 * surrounding JSON.
 */
const documentBody = json({ limit: Math.ceil((MAX_DOCUMENT_BYTES * 4) / 3) + 64 * 1024 });

router.get('/', asyncHandler(listDocuments));
router.post('/', uploadLimiter, documentBody, asyncHandler(createDocument));
router.get('/:documentId', asyncHandler(getDocument));
router.patch('/:documentId', asyncHandler(updateDocument));
router.delete('/:documentId', asyncHandler(deleteDocument));

export default router;
